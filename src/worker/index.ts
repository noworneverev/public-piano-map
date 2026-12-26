import { Hono } from 'hono';
import { cors } from 'hono/cors';
import {
  createCheckinSchema,
  pianoCreateSchema,
  pianoPatchSchema,
  revertPianoSchema,
  syncCheckinsSchema,
  verifyPianoSchema,
} from '../shared/schemas';
import type { Piano, PianoCheckin, PianoEditableFields } from '../shared/types';
import {
  bumpDatasetVersion,
  checkRateLimit,
  computeChangedFields,
  detectVandalismAttempt,
  ensureInitialized,
  getBaseDatasetIndex,
  getDatasetVersion,
  materializeBaselineIntoD1,
  pickEditableFields,
  rowToPiano,
  rowToRevision,
  sha256Short,
  slugify,
  syntheticBaselineRevision,
  type PianoRow,
  type RevisionRow,
} from './db';
import { verifyFirebaseIdToken, type VerifiedFirebaseUser } from './firebaseAuth';

type Bindings = {
  DB: D1Database;
  ASSETS?: Fetcher;
  FIREBASE_PROJECT_ID?: string;
};

const app = new Hono<{ Bindings: Bindings }>();

app.use(
  '/api/*',
  cors({
    origin: '*',
    allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'If-None-Match'],
  })
);

// Ensure D1 schema exists before API operations
app.use('/api/*', async (c, next) => {
  await ensureInitialized(c.env.DB);
  await next();
});

function getClientIp(c: { req: { header: (name: string) => string | undefined } }): string {
  return (
    c.req.header('cf-connecting-ip') ??
    c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ??
    'local-dev'
  );
}

// Pure IP hash for rate-limiting (untrusted clientToken CANNOT bypass IP quotas!)
async function getIpHash(c: { req: { header: (name: string) => string | undefined } }) {
  return sha256Short(`ip:${getClientIp(c)}`);
}

// Combined actor hash for revision audit attribution & anonymous check-in claiming
async function getActorHash(
  c: { req: { header: (name: string) => string | undefined } },
  clientToken?: string
) {
  return sha256Short(`${getClientIp(c)}:${clientToken ?? 'anon'}`);
}

async function resolvePianoForWrite(
  db: D1Database,
  reqUrl: string,
  assets: Fetcher | undefined,
  id: string
): Promise<Piano | null> {
  const row = await db.prepare('SELECT * FROM pianos WHERE id = ?').bind(id).first<PianoRow>();
  if (row) return rowToPiano(row);

  const baseIdx = await getBaseDatasetIndex(reqUrl, assets);
  const base = baseIdx.byId.get(id);
  if (!base) return null;

  await materializeBaselineIntoD1(db, base);
  const materialized = await db.prepare('SELECT * FROM pianos WHERE id = ?').bind(id).first<PianoRow>();
  return materialized ? rowToPiano(materialized) : base;
}

// Health check
app.get('/api/health', async (c) => {
  const version = await getDatasetVersion(c.env.DB);
  const baseIdx = await getBaseDatasetIndex(c.req.url, c.env.ASSETS);
  const deltaRow = await c.env.DB.prepare('SELECT COUNT(*) as cnt FROM pianos').first<{
    cnt: number;
  }>();
  return c.json({
    ok: true,
    datasetVersion: version,
    baselineCount: baseIdx.all.length,
    d1OverlayCount: deltaRow?.cnt ?? 0,
    timestamp: new Date().toISOString(),
  });
});

// Zero-Cost Delta Endpoint: ONLY community-created / community-edited rows from D1!
// The 9,300+ baseline dataset is served directly by Cloudflare Static Assets CDN (/data/pianos-base.json)
app.get('/api/pianos/delta', async (c) => {
  const version = await getDatasetVersion(c.env.DB);
  const etag = `W/"delta-v${version}"`;
  const ifNoneMatch = c.req.header('if-none-match');
  if (ifNoneMatch && ifNoneMatch === etag) {
    return c.body(null, 304, {
      ETag: etag,
      'Cache-Control': 'public, max-age=15, stale-while-revalidate=60',
    });
  }

  const { results } = await c.env.DB.prepare(
    'SELECT * FROM pianos ORDER BY updated_at DESC'
  ).all<PianoRow>();

  const pianos = (results ?? []).map(rowToPiano);
  c.header('ETag', etag);
  c.header('Cache-Control', 'public, max-age=15, stale-while-revalidate=60');
  return c.json({
    version,
    count: pianos.length,
    pianos,
  });
});

// Full merged JSON API endpoint (for external consumers / scripts)
app.get('/api/pianos', async (c) => {
  const version = await getDatasetVersion(c.env.DB);
  const etag = `W/"pianos-v${version}"`;
  const ifNoneMatch = c.req.header('if-none-match');
  if (ifNoneMatch && ifNoneMatch === etag) {
    return c.body(null, 304, {
      ETag: etag,
      'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
    });
  }

  const [baseIdx, deltaRes] = await Promise.all([
    getBaseDatasetIndex(c.req.url, c.env.ASSETS),
    c.env.DB.prepare('SELECT * FROM pianos ORDER BY updated_at DESC').all<PianoRow>(),
  ]);

  const mergedMap = new Map<string, Piano>();
  for (const p of baseIdx.all) mergedMap.set(p.id, p);
  for (const row of deltaRes.results ?? []) {
    const p = rowToPiano(row);
    mergedMap.set(p.id, p);
  }

  const pianos = Array.from(mergedMap.values());
  c.header('ETag', etag);
  c.header('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  return c.json({
    version,
    count: pianos.length,
    pianos,
  });
});

// CC0 Open Data GeoJSON Export (merges 9,300+ baseline + live community edits)
app.get('/api/pianos.geojson', async (c) => {
  const [baseIdx, deltaRes] = await Promise.all([
    getBaseDatasetIndex(c.req.url, c.env.ASSETS),
    c.env.DB.prepare('SELECT * FROM pianos').all<PianoRow>(),
  ]);

  const merged = new Map<string, Piano>();
  for (const p of baseIdx.all) merged.set(p.id, p);
  for (const row of deltaRes.results ?? []) {
    const p = rowToPiano(row);
    merged.set(p.id, p);
  }

  const features = [];
  for (const p of merged.values()) {
    if (p.status === 'removed') continue;
    features.push({
      type: 'Feature',
      id: p.id,
      geometry: {
        type: 'Point',
        coordinates: [p.lng, p.lat],
      },
      properties: {
        amenity: 'piano',
        slug: p.slug,
        name: p.name,
        name_en: p.nameEn,
        city: p.city,
        country: p.country,
        country_code: p.countryCode,
        micro_location: p.microLocation,
        piano_type: p.pianoType,
        brand: p.brand,
        model: p.model,
        status: p.status,
        access: p.accessType,
        indoor: p.isIndoor,
        condition_rating: p.conditionRating,
        verified_count: p.verifiedCount,
        last_verified_at: p.lastVerifiedAt,
        timezone: p.timezone,
        hours_summary: p.hours.summary ?? null,
      },
    });
  }

  c.header('Content-Type', 'application/geo+json; charset=utf-8');
  c.header('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
  return c.body(
    JSON.stringify({
      type: 'FeatureCollection',
      license: 'CC0-1.0',
      generatedAt: new Date().toISOString(),
      count: features.length,
      features,
    })
  );
});

// Single piano lookup (checks D1 overlay first, falls back to baseline)
app.get('/api/pianos/:idOrSlug', async (c) => {
  const key = c.req.param('idOrSlug');
  const row = await c.env.DB.prepare('SELECT * FROM pianos WHERE id = ? OR slug = ? LIMIT 1')
    .bind(key, key)
    .first<PianoRow>();

  if (row) {
    const { results: revRows } = await c.env.DB.prepare(
      'SELECT * FROM piano_revisions WHERE piano_id = ? ORDER BY version DESC LIMIT 30'
    )
      .bind(row.id)
      .all<RevisionRow>();

    return c.json({
      piano: rowToPiano(row),
      revisions: (revRows ?? []).map(rowToRevision),
    });
  }

  const baseIdx = await getBaseDatasetIndex(c.req.url, c.env.ASSETS);
  const base = baseIdx.byId.get(key) ?? baseIdx.bySlug.get(key);
  if (!base) {
    return c.json({ error: 'Piano not found' }, 404);
  }

  return c.json({
    piano: base,
    revisions: [syntheticBaselineRevision(base)],
  });
});

// Revision history endpoint
app.get('/api/pianos/:id/revisions', async (c) => {
  const id = c.req.param('id');
  const { results } = await c.env.DB.prepare(
    'SELECT * FROM piano_revisions WHERE piano_id = ? ORDER BY version DESC LIMIT 50'
  )
    .bind(id)
    .all<RevisionRow>();

  if (results && results.length > 0) {
    return c.json({ revisions: results.map(rowToRevision) });
  }

  const baseIdx = await getBaseDatasetIndex(c.req.url, c.env.ASSETS);
  const base = baseIdx.byId.get(id);
  return c.json({
    revisions: base ? [syntheticBaselineRevision(base)] : [],
  });
});

// Zero-Login Create Piano
app.post('/api/pianos', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = pianoCreateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Validation failed', details: parsed.error.flatten() }, 400);
  }

  const data = parsed.data;
  const [ipHash, actorHash] = await Promise.all([
    getIpHash(c),
    getActorHash(c, data.clientToken),
  ]);
  const limit = await checkRateLimit(c.env.DB, `create:${ipHash}`, 15, 3600);
  if (!limit.allowed) {
    return c.json(
      { error: 'Too many new pianos submitted recently. Please wait a bit before adding more.' },
      429
    );
  }

  const now = new Date().toISOString();
  const id = `pm-${crypto.randomUUID().slice(0, 12)}`;
  let slug = slugify(data.nameEn || data.name, data.city);

  const [existingSlug, baseIdx] = await Promise.all([
    c.env.DB.prepare('SELECT id FROM pianos WHERE slug = ?').bind(slug).first(),
    getBaseDatasetIndex(c.req.url, c.env.ASSETS),
  ]);
  if (existingSlug || baseIdx.bySlug.has(slug)) {
    slug = `${slug}-${crypto.randomUUID().slice(0, 4)}`;
  }

  const editable: PianoEditableFields = {
    name: data.name,
    nameEn: data.nameEn ?? null,
    aliases: data.aliases,
    lat: data.lat,
    lng: data.lng,
    countryCode: data.countryCode,
    country: data.country,
    city: data.city,
    district: data.district ?? null,
    address: data.address,
    microLocation: data.microLocation,
    timezone: data.timezone,
    pianoType: data.pianoType,
    brand: data.brand ?? null,
    model: data.model ?? null,
    finish: data.finish ?? null,
    status: data.status,
    conditionRating: data.conditionRating ?? null,
    conditionNotes: data.conditionNotes ?? null,
    issueTags: data.issueTags,
    isIndoor: data.isIndoor,
    accessType: data.accessType,
    rules: data.rules,
    hours: data.hours,
    photoUrl: data.photoUrl ?? null,
    sourceUrl: data.sourceUrl ?? null,
  };

  const editorName = data.editorName?.trim() || 'Anonymous Pianist';
  const summary = data.summary?.trim() || 'Added new public piano';
  const revId = `rev-${crypto.randomUUID().slice(0, 12)}`;

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO pianos (
        id, slug, name, name_en, aliases_json, lat, lng,
        country_code, country, city, district, address, micro_location, timezone,
        piano_type, brand, model, finish, status, condition_rating, condition_notes,
        issue_tags_json, is_indoor, access_type, rules_json, hours_json,
        photo_url, source_url, verified_count, last_verified_at, created_at, updated_at, version
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, 1)`
    ).bind(
      id,
      slug,
      editable.name,
      editable.nameEn,
      JSON.stringify(editable.aliases),
      editable.lat,
      editable.lng,
      editable.countryCode,
      editable.country,
      editable.city,
      editable.district,
      editable.address,
      editable.microLocation,
      editable.timezone,
      editable.pianoType,
      editable.brand,
      editable.model,
      editable.finish,
      editable.status,
      editable.conditionRating,
      editable.conditionNotes,
      JSON.stringify(editable.issueTags),
      editable.isIndoor ? 1 : 0,
      editable.accessType,
      JSON.stringify(editable.rules),
      JSON.stringify(editable.hours),
      editable.photoUrl,
      editable.sourceUrl,
      now,
      now,
      now
    ),
    c.env.DB.prepare(
      `INSERT INTO piano_revisions (
        id, piano_id, version, action, editor_name, editor_hash,
        summary, changed_fields_json, before_data_json, after_data_json, created_at
      ) VALUES (?, ?, 1, 'create', ?, ?, ?, ?, NULL, ?, ?)`
    ).bind(
      revId,
      id,
      editorName,
      actorHash,
      summary,
      JSON.stringify(Object.keys(editable)),
      JSON.stringify(editable),
      now
    ),
  ]);

  const datasetVersion = await bumpDatasetVersion(c.env.DB);
  const createdRow = await c.env.DB.prepare('SELECT * FROM pianos WHERE id = ?')
    .bind(id)
    .first<PianoRow>();

  return c.json(
    {
      piano: createdRow ? rowToPiano(createdRow) : null,
      datasetVersion,
    },
    201
  );
});

// Zero-Login Inline Edit Piano (supports editing ANY of the 9,300+ global pianos!)
app.patch('/api/pianos/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => null);
  const parsed = pianoPatchSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Validation failed', details: parsed.error.flatten() }, 400);
  }

  const patch = parsed.data;
  const [ipHash, actorHash] = await Promise.all([
    getIpHash(c),
    getActorHash(c, patch.clientToken),
  ]);
  const limit = await checkRateLimit(c.env.DB, `edit:${ipHash}`, 40, 3600);
  if (!limit.allowed) {
    return c.json({ error: 'Edit rate limit reached. Please try again later.' }, 429);
  }

  const current = await resolvePianoForWrite(c.env.DB, c.req.url, c.env.ASSETS, id);
  if (!current) {
    return c.json({ error: 'Piano not found' }, 404);
  }

  if (patch.expectedVersion && patch.expectedVersion !== current.version) {
    return c.json(
      {
        error: 'Someone else just edited this piano. Please refresh to see the latest details.',
        current,
      },
      409
    );
  }

  const before = pickEditableFields(current);
  const after: PianoEditableFields = {
    name: patch.name ?? before.name,
    nameEn: patch.nameEn !== undefined ? patch.nameEn : before.nameEn,
    aliases: patch.aliases ?? before.aliases,
    lat: patch.lat ?? before.lat,
    lng: patch.lng ?? before.lng,
    countryCode: patch.countryCode ?? before.countryCode,
    country: patch.country ?? before.country,
    city: patch.city ?? before.city,
    district: patch.district !== undefined ? patch.district : before.district,
    address: patch.address ?? before.address,
    microLocation: patch.microLocation ?? before.microLocation,
    timezone: patch.timezone ?? before.timezone,
    pianoType: patch.pianoType ?? before.pianoType,
    brand: patch.brand !== undefined ? patch.brand : before.brand,
    model: patch.model !== undefined ? patch.model : before.model,
    finish: patch.finish !== undefined ? patch.finish : before.finish,
    status: patch.status ?? before.status,
    conditionRating:
      patch.conditionRating !== undefined ? patch.conditionRating : before.conditionRating,
    conditionNotes:
      patch.conditionNotes !== undefined ? patch.conditionNotes : before.conditionNotes,
    issueTags: patch.issueTags ?? before.issueTags,
    isIndoor: patch.isIndoor ?? before.isIndoor,
    accessType: patch.accessType ?? before.accessType,
    rules: patch.rules ? { ...before.rules, ...patch.rules } : before.rules,
    hours: patch.hours !== undefined ? patch.hours : before.hours,
    photoUrl: patch.photoUrl !== undefined ? patch.photoUrl : before.photoUrl,
    sourceUrl: patch.sourceUrl !== undefined ? patch.sourceUrl : before.sourceUrl,
  };

  const changedFields = computeChangedFields(before, after);
  if (changedFields.length === 0) {
    return c.json({ piano: current, unchanged: true });
  }

  const vandalismReason = detectVandalismAttempt(before, after, patch.summary);
  if (vandalismReason) {
    return c.json({ error: vandalismReason }, 422);
  }

  const now = new Date().toISOString();
  const nextVersion = current.version + 1;
  const revId = `rev-${crypto.randomUUID().slice(0, 12)}`;
  const editorName = patch.editorName?.trim() || 'Anonymous Pianist';
  const action =
    changedFields.length === 1 && changedFields[0] === 'status' ? 'status_change' : 'edit';

  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE pianos SET
        name = ?, name_en = ?, aliases_json = ?, lat = ?, lng = ?,
        country_code = ?, country = ?, city = ?, district = ?, address = ?,
        micro_location = ?, timezone = ?, piano_type = ?, brand = ?, model = ?,
        finish = ?, status = ?, condition_rating = ?, condition_notes = ?,
        issue_tags_json = ?, is_indoor = ?, access_type = ?, rules_json = ?,
        hours_json = ?, photo_url = ?, source_url = ?, updated_at = ?, version = ?
      WHERE id = ?`
    ).bind(
      after.name,
      after.nameEn,
      JSON.stringify(after.aliases),
      after.lat,
      after.lng,
      after.countryCode,
      after.country,
      after.city,
      after.district,
      after.address,
      after.microLocation,
      after.timezone,
      after.pianoType,
      after.brand,
      after.model,
      after.finish,
      after.status,
      after.conditionRating,
      after.conditionNotes,
      JSON.stringify(after.issueTags),
      after.isIndoor ? 1 : 0,
      after.accessType,
      JSON.stringify(after.rules),
      JSON.stringify(after.hours),
      after.photoUrl,
      after.sourceUrl,
      now,
      nextVersion,
      id
    ),
    c.env.DB.prepare(
      `INSERT INTO piano_revisions (
        id, piano_id, version, action, editor_name, editor_hash,
        summary, changed_fields_json, before_data_json, after_data_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      revId,
      id,
      nextVersion,
      action,
      editorName,
      actorHash,
      patch.summary?.trim() || null,
      JSON.stringify(changedFields),
      JSON.stringify(before),
      JSON.stringify(after),
      now
    ),
  ]);

  const datasetVersion = await bumpDatasetVersion(c.env.DB);
  const updatedRow = await c.env.DB.prepare('SELECT * FROM pianos WHERE id = ?')
    .bind(id)
    .first<PianoRow>();

  return c.json({
    piano: updatedRow ? rowToPiano(updatedRow) : null,
    changedFields,
    datasetVersion,
  });
});

// 1-Tap Heartbeat Verification ("Still here & playable" or quick condition report)
app.post('/api/pianos/:id/verify', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const parsed = verifyPianoSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid verification payload', details: parsed.error.flatten() }, 400);
  }

  const input = parsed.data;
  const [ipHash, actorHash] = await Promise.all([
    getIpHash(c),
    getActorHash(c, input.clientToken),
  ]);
  const limit = await checkRateLimit(c.env.DB, `verify:${ipHash}:${id}`, 4, 3600);
  if (!limit.allowed) {
    return c.json({ error: 'You already verified this piano recently. Thank you!' }, 429);
  }

  const current = await resolvePianoForWrite(c.env.DB, c.req.url, c.env.ASSETS, id);
  if (!current) {
    return c.json({ error: 'Piano not found' }, 404);
  }

  const before = pickEditableFields(current);
  const after: PianoEditableFields = {
    ...before,
    status: input.status ?? before.status,
    conditionRating:
      input.conditionRating !== undefined ? input.conditionRating : before.conditionRating,
    conditionNotes:
      input.conditionNotes !== undefined ? input.conditionNotes : before.conditionNotes,
    issueTags: input.issueTags !== undefined ? input.issueTags : before.issueTags,
  };

  const changedFields = computeChangedFields(before, after);
  const now = new Date().toISOString();
  const nextVersion = current.version + 1;
  const revId = `rev-${crypto.randomUUID().slice(0, 12)}`;
  const editorName = input.editorName?.trim() || 'Anonymous Pianist';

  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE pianos SET
        status = ?, condition_rating = ?, condition_notes = ?, issue_tags_json = ?,
        verified_count = verified_count + 1, last_verified_at = ?, updated_at = ?, version = ?
      WHERE id = ?`
    ).bind(
      after.status,
      after.conditionRating,
      after.conditionNotes,
      JSON.stringify(after.issueTags),
      now,
      now,
      nextVersion,
      id
    ),
    c.env.DB.prepare(
      `INSERT INTO piano_revisions (
        id, piano_id, version, action, editor_name, editor_hash,
        summary, changed_fields_json, before_data_json, after_data_json, created_at
      ) VALUES (?, ?, ?, 'verify', ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      revId,
      id,
      nextVersion,
      editorName,
      actorHash,
      input.summary?.trim() ||
        (input.status === 'active'
          ? 'Confirmed piano is present and playable'
          : `Reported status: ${input.status}`),
      JSON.stringify(changedFields.length > 0 ? changedFields : ['lastVerifiedAt']),
      JSON.stringify(before),
      JSON.stringify(after),
      now
    ),
  ]);

  const datasetVersion = await bumpDatasetVersion(c.env.DB);
  const updatedRow = await c.env.DB.prepare('SELECT * FROM pianos WHERE id = ?')
    .bind(id)
    .first<PianoRow>();

  return c.json({
    piano: updatedRow ? rowToPiano(updatedRow) : null,
    datasetVersion,
  });
});

// Wikipedia-style 1-Click Revert to any previous revision
app.post('/api/pianos/:id/revert', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => null);
  const parsed = revertPianoSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid revert request' }, 400);
  }

  const input = parsed.data;
  const [ipHash, actorHash] = await Promise.all([
    getIpHash(c),
    getActorHash(c, input.clientToken),
  ]);
  const limit = await checkRateLimit(c.env.DB, `revert:${ipHash}`, 15, 3600);
  if (!limit.allowed) {
    return c.json({ error: 'Too many revert requests. Please wait.' }, 429);
  }

  const currentRow = await c.env.DB.prepare('SELECT * FROM pianos WHERE id = ?')
    .bind(id)
    .first<PianoRow>();
  if (!currentRow) {
    return c.json({ error: 'Piano not found' }, 404);
  }

  const targetRevRow = await c.env.DB.prepare(
    'SELECT * FROM piano_revisions WHERE id = ? AND piano_id = ?'
  )
    .bind(input.revisionId, id)
    .first<RevisionRow>();

  if (!targetRevRow || !targetRevRow.after_data_json) {
    return c.json({ error: 'Target revision not found or has no snapshot' }, 404);
  }

  const current = rowToPiano(currentRow);
  const before = pickEditableFields(current);
  const restored = JSON.parse(targetRevRow.after_data_json) as PianoEditableFields;
  const changedFields = computeChangedFields(before, restored);

  if (changedFields.length === 0) {
    return c.json({ piano: current, unchanged: true });
  }

  const now = new Date().toISOString();
  const nextVersion = current.version + 1;
  const revId = `rev-${crypto.randomUUID().slice(0, 12)}`;
  const editorName = input.editorName?.trim() || 'Anonymous Pianist';

  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE pianos SET
        name = ?, name_en = ?, aliases_json = ?, lat = ?, lng = ?,
        country_code = ?, country = ?, city = ?, district = ?, address = ?,
        micro_location = ?, timezone = ?, piano_type = ?, brand = ?, model = ?,
        finish = ?, status = ?, condition_rating = ?, condition_notes = ?,
        issue_tags_json = ?, is_indoor = ?, access_type = ?, rules_json = ?,
        hours_json = ?, photo_url = ?, source_url = ?, updated_at = ?, version = ?
      WHERE id = ?`
    ).bind(
      restored.name,
      restored.nameEn ?? null,
      JSON.stringify(restored.aliases ?? []),
      restored.lat,
      restored.lng,
      restored.countryCode ?? 'ZZ',
      restored.country,
      restored.city,
      restored.district ?? null,
      restored.address ?? '',
      restored.microLocation ?? '',
      restored.timezone ?? 'UTC',
      restored.pianoType ?? 'upright',
      restored.brand ?? null,
      restored.model ?? null,
      restored.finish ?? null,
      restored.status ?? 'active',
      restored.conditionRating ?? null,
      restored.conditionNotes ?? null,
      JSON.stringify(restored.issueTags ?? []),
      restored.isIndoor ? 1 : 0,
      restored.accessType ?? 'free',
      JSON.stringify(restored.rules ?? {}),
      JSON.stringify(restored.hours ?? {}),
      restored.photoUrl ?? null,
      restored.sourceUrl ?? null,
      now,
      nextVersion,
      id
    ),
    c.env.DB.prepare(
      `INSERT INTO piano_revisions (
        id, piano_id, version, action, editor_name, editor_hash,
        summary, changed_fields_json, before_data_json, after_data_json, created_at
      ) VALUES (?, ?, ?, 'revert', ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      revId,
      id,
      nextVersion,
      editorName,
      actorHash,
      input.summary?.trim() || `Reverted to version v${targetRevRow.version}`,
      JSON.stringify(changedFields),
      JSON.stringify(before),
      JSON.stringify(restored),
      now
    ),
  ]);

  const datasetVersion = await bumpDatasetVersion(c.env.DB);
  const updatedRow = await c.env.DB.prepare('SELECT * FROM pianos WHERE id = ?')
    .bind(id)
    .first<PianoRow>();

  return c.json({
    piano: updatedRow ? rowToPiano(updatedRow) : null,
    datasetVersion,
  });
});

// Detect image MIME strictly by magic bytes (prevents spoofed uploads)
function detectImageMime(bytes: Uint8Array): string | null {
  if (bytes.length < 12) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'image/png';
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

// List uploaded photos for a piano
app.get('/api/pianos/:id/photos', async (c) => {
  const id = c.req.param('id');
  const { results } = await c.env.DB.prepare(
    'SELECT id, piano_id, content_type, size_bytes, caption, uploader_name, created_at FROM piano_photos WHERE piano_id = ? ORDER BY created_at DESC LIMIT 24'
  )
    .bind(id)
    .all<{
      id: string;
      piano_id: string;
      content_type: string;
      size_bytes: number;
      caption: string | null;
      uploader_name: string;
      created_at: string;
    }>();

  const photos = (results ?? []).map((r) => ({
    id: r.id,
    pianoId: r.piano_id,
    url: `/api/photos/${r.id}`,
    caption: r.caption,
    uploaderName: r.uploader_name,
    sizeBytes: Number(r.size_bytes),
    createdAt: r.created_at,
  }));

  return c.json({ photos });
});

// Direct photo upload (compressed client-side WebP/JPEG -> D1 BLOB, $0 no R2 needed)
app.post('/api/pianos/:id/photos', async (c) => {
  const id = c.req.param('id');
  const formData = await c.req.formData().catch(() => null);
  if (!formData) {
    return c.json({ error: 'Expected multipart form data with a photo file' }, 400);
  }

  const fileEntry = formData.get('file');
  if (!fileEntry || typeof fileEntry === 'string') {
    return c.json({ error: 'Photo file is required' }, 400);
  }
  const file = fileEntry as File;

  const clientToken = String(formData.get('clientToken') ?? '');
  const caption = String(formData.get('caption') ?? '').trim().slice(0, 140) || null;
  const uploaderName = String(formData.get('uploaderName') ?? '').trim().slice(0, 40) || 'Anonymous';

  const [ipHash, actorHash] = await Promise.all([
    getIpHash(c),
    getActorHash(c, clientToken || undefined),
  ]);
  const limit = await checkRateLimit(c.env.DB, `photo:${ipHash}`, 12, 3600);
  if (!limit.allowed) {
    return c.json({ error: 'Too many photo uploads recently. Please wait a bit.' }, 429);
  }

  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const MAX_BYTES = 350 * 1024; // 350 KB compressed limit
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_BYTES) {
    return c.json({ error: 'Photo must be under 350 KB after compression.' }, 413);
  }

  const mime = detectImageMime(bytes);
  if (!mime) {
    return c.json({ error: 'Unsupported image format. Please upload JPG, PNG, or WebP.' }, 415);
  }

  // Free-tier D1 storage guardrails: cap per-piano photos & total photo table bytes (3 GB ceiling < 5 GB D1 free tier)
  const [pianoPhotoCount, totalPhotoBytes] = await Promise.all([
    c.env.DB.prepare('SELECT COUNT(*) as cnt FROM piano_photos WHERE piano_id = ?')
      .bind(id)
      .first<{ cnt: number }>(),
    c.env.DB.prepare('SELECT COALESCE(SUM(size_bytes), 0) as total FROM piano_photos').first<{
      total: number;
    }>(),
  ]);
  if ((pianoPhotoCount?.cnt ?? 0) >= 16) {
    return c.json({ error: 'This piano already has the maximum number of photos (16).' }, 429);
  }
  const MAX_GLOBAL_PHOTO_BYTES = 3 * 1024 * 1024 * 1024;
  if ((totalPhotoBytes?.total ?? 0) + bytes.byteLength > MAX_GLOBAL_PHOTO_BYTES) {
    return c.json({ error: 'Photo storage capacity reached. Please try again later.' }, 507);
  }

  const current = await resolvePianoForWrite(c.env.DB, c.req.url, c.env.ASSETS, id);
  if (!current) {
    return c.json({ error: 'Piano not found' }, 404);
  }

  const photoId = `ph-${crypto.randomUUID().slice(0, 12)}`;
  const photoUrl = `/api/photos/${photoId}`;
  const now = new Date().toISOString();
  const nextVersion = current.version + 1;
  const revId = `rev-${crypto.randomUUID().slice(0, 12)}`;
  const before = pickEditableFields(current);
  const after: PianoEditableFields = { ...before, photoUrl };

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO piano_photos (
        id, piano_id, content_type, size_bytes, data, caption, uploader_name, uploader_hash, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(photoId, id, mime, bytes.byteLength, bytes, caption, uploaderName, actorHash, now),
    c.env.DB.prepare(
      'UPDATE pianos SET photo_url = ?, updated_at = ?, version = ? WHERE id = ?'
    ).bind(photoUrl, now, nextVersion, id),
    c.env.DB.prepare(
      `INSERT INTO piano_revisions (
        id, piano_id, version, action, editor_name, editor_hash,
        summary, changed_fields_json, before_data_json, after_data_json, created_at
      ) VALUES (?, ?, ?, 'edit', ?, ?, ?, '["photoUrl"]', ?, ?, ?)`
    ).bind(
      revId,
      id,
      nextVersion,
      uploaderName,
      actorHash,
      caption ? `Uploaded photo: ${caption}` : 'Uploaded piano photo',
      JSON.stringify(before),
      JSON.stringify(after),
      now
    ),
  ]);

  const datasetVersion = await bumpDatasetVersion(c.env.DB);
  const updatedRow = await c.env.DB.prepare('SELECT * FROM pianos WHERE id = ?')
    .bind(id)
    .first<PianoRow>();

  return c.json(
    {
      photo: {
        id: photoId,
        pianoId: id,
        url: photoUrl,
        caption,
        uploaderName,
        sizeBytes: bytes.byteLength,
        createdAt: now,
      },
      piano: updatedRow ? rowToPiano(updatedRow) : { ...current, photoUrl },
      datasetVersion,
    },
    201
  );
});

// Serve uploaded photo with 1-year immutable CDN caching (zero repeat D1 reads!)
app.get('/api/photos/:photoId', async (c) => {
  const photoId = c.req.param('photoId');
  const row = await c.env.DB.prepare(
    'SELECT content_type, data FROM piano_photos WHERE id = ? LIMIT 1'
  )
    .bind(photoId)
    .first<{ content_type: string; data: ArrayBuffer | Uint8Array | number[] }>();

  if (!row || !row.data) {
    return c.json({ error: 'Photo not found' }, 404);
  }

  const rawBytes =
    row.data instanceof Uint8Array
      ? row.data
      : row.data instanceof ArrayBuffer
        ? new Uint8Array(row.data)
        : new Uint8Array(row.data);

  return new Response(rawBytes, {
    headers: {
      'Content-Type': row.content_type,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Access-Control-Allow-Origin': '*',
    },
  });
});

async function getOptionalAuthUser(c: {
  req: { header: (name: string) => string | undefined };
  env: Bindings;
}): Promise<VerifiedFirebaseUser | null> {
  const auth = c.req.header('authorization');
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  if (!token) return null;
  const projectId = c.env.FIREBASE_PROJECT_ID || 'public-piano-map';
  return verifyFirebaseIdToken(token, projectId);
}

async function upsertUser(db: D1Database, user: VerifiedFirebaseUser): Promise<void> {
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO users (uid, email, display_name, photo_url, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(uid) DO UPDATE SET
         email = excluded.email,
         display_name = excluded.display_name,
         photo_url = excluded.photo_url,
         updated_at = excluded.updated_at`
    )
    .bind(user.uid, user.email, user.displayName, user.photoUrl, now, now)
    .run();
}

interface CheckinRow {
  id: string;
  piano_id: string;
  user_uid: string | null;
  display_name: string;
  user_photo_url: string | null;
  piece_played: string | null;
  note: string | null;
  played_at: string;
  created_at: string;
}

function rowToCheckin(r: CheckinRow): PianoCheckin {
  return {
    id: r.id,
    pianoId: r.piano_id,
    userUid: r.user_uid,
    displayName: r.display_name,
    userPhotoUrl: r.user_photo_url,
    piecePlayed: r.piece_played,
    note: r.note,
    playedAt: r.played_at,
    createdAt: r.created_at,
    synced: true,
  };
}

// List public recent check-ins for a piano
app.get('/api/pianos/:id/checkins', async (c) => {
  const id = c.req.param('id');
  const { results } = await c.env.DB.prepare(
    'SELECT id, piano_id, user_uid, display_name, user_photo_url, piece_played, note, played_at, created_at FROM piano_checkins WHERE piano_id = ? ORDER BY played_at DESC LIMIT 20'
  )
    .bind(id)
    .all<CheckinRow>();

  return c.json({
    checkins: (results ?? []).map(rowToCheckin),
  });
});

// Check in at a piano (works BOTH logged in via Firebase Google Auth AND logged out!)
// Automatically refreshes the piano's last_verified_at & verified_count!
app.post('/api/pianos/:id/checkins', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const parsed = createCheckinSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid check-in payload', details: parsed.error.flatten() }, 400);
  }

  const input = parsed.data;
  const authUser = await getOptionalAuthUser(c);
  const [ipHash, actorHash] = await Promise.all([
    getIpHash(c),
    getActorHash(c, authUser?.uid ?? input.clientToken),
  ]);
  const limit = await checkRateLimit(c.env.DB, `checkin:${authUser?.uid ?? ipHash}`, 30, 3600);
  if (!limit.allowed) {
    return c.json({ error: 'Too many check-ins in a short time. Please wait a moment.' }, 429);
  }

  const current = await resolvePianoForWrite(c.env.DB, c.req.url, c.env.ASSETS, id);
  if (!current) {
    return c.json({ error: 'Piano not found' }, 404);
  }

  if (authUser) {
    await upsertUser(c.env.DB, authUser);
  }

  const now = new Date().toISOString();
  const playedAt = input.playedAt ?? now;
  const checkinId = `ck-${crypto.randomUUID().slice(0, 12)}`;
  const displayName = authUser?.displayName || input.displayName?.trim() || 'Pianist';
  const userPhotoUrl = authUser?.photoUrl ?? null;

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO piano_checkins (
        id, piano_id, user_uid, actor_hash, display_name, user_photo_url,
        piece_played, note, played_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      checkinId,
      id,
      authUser?.uid ?? null,
      actorHash,
      displayName,
      userPhotoUrl,
      input.piecePlayed || null,
      input.note || null,
      playedAt,
      now
    ),
    c.env.DB.prepare(
      `UPDATE pianos SET
        verified_count = verified_count + 1,
        last_verified_at = ?,
        updated_at = ?
       WHERE id = ?`
    ).bind(now, now, id),
  ]);

  const datasetVersion = await bumpDatasetVersion(c.env.DB);
  const updatedRow = await c.env.DB.prepare('SELECT * FROM pianos WHERE id = ?')
    .bind(id)
    .first<PianoRow>();

  return c.json(
    {
      checkin: {
        id: checkinId,
        pianoId: id,
        userUid: authUser?.uid ?? null,
        displayName,
        userPhotoUrl,
        piecePlayed: input.piecePlayed || null,
        note: input.note || null,
        playedAt,
        createdAt: now,
        synced: true,
      },
      piano: updatedRow ? rowToPiano(updatedRow) : current,
      datasetVersion,
    },
    201
  );
});

// Get authenticated user's complete cross-device Piano Passport
app.get('/api/me/checkins', async (c) => {
  const authUser = await getOptionalAuthUser(c);
  if (!authUser) {
    return c.json({ error: 'Authentication required' }, 401);
  }

  await upsertUser(c.env.DB, authUser);
  const { results } = await c.env.DB.prepare(
    'SELECT id, piano_id, user_uid, display_name, user_photo_url, piece_played, note, played_at, created_at FROM piano_checkins WHERE user_uid = ? ORDER BY played_at DESC LIMIT 500'
  )
    .bind(authUser.uid)
    .all<CheckinRow>();

  return c.json({
    user: authUser,
    checkins: (results ?? []).map(rowToCheckin),
  });
});

// Merge pre-login local check-ins into user's cloud Passport upon Google Sign-In
app.post('/api/me/checkins/sync', async (c) => {
  const authUser = await getOptionalAuthUser(c);
  if (!authUser) {
    return c.json({ error: 'Authentication required' }, 401);
  }

  const body = await c.req.json().catch(() => null);
  const parsed = syncCheckinsSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid sync payload' }, 400);
  }

  await upsertUser(c.env.DB, authUser);
  const actorHash = await getActorHash(c, authUser.uid);
  const anonActorHash = parsed.data.clientToken
    ? await getActorHash(c, parsed.data.clientToken)
    : null;
  const now = new Date().toISOString();

  const existingRes = await c.env.DB.prepare(
    'SELECT piano_id, played_at FROM piano_checkins WHERE user_uid = ?'
  )
    .bind(authUser.uid)
    .all<{ piano_id: string; played_at: string }>();

  const existingKeys = new Set(
    (existingRes.results ?? []).map((r) => `${r.piano_id}|${r.played_at.slice(0, 10)}`)
  );

  const claimableIds = new Set<string>();
  if (anonActorHash) {
    const anonRes = await c.env.DB.prepare(
      'SELECT id FROM piano_checkins WHERE user_uid IS NULL AND actor_hash = ?'
    )
      .bind(anonActorHash)
      .all<{ id: string }>();
    for (const r of anonRes.results ?? []) claimableIds.add(r.id);
  }

  const ops: D1PreparedStatement[] = [];
  for (const item of parsed.data.items) {
    const dedupeKey = `${item.pianoId}|${item.playedAt.slice(0, 10)}`;
    if (existingKeys.has(dedupeKey)) continue;
    existingKeys.add(dedupeKey);

    if (item.id && claimableIds.has(item.id)) {
      ops.push(
        c.env.DB.prepare(
          `UPDATE piano_checkins
           SET user_uid = ?, actor_hash = ?, display_name = ?, user_photo_url = ?
           WHERE id = ? AND user_uid IS NULL AND piano_id = ?`
        ).bind(
          authUser.uid,
          actorHash,
          authUser.displayName,
          authUser.photoUrl,
          item.id,
          item.pianoId
        )
      );
    } else {
      ops.push(
        c.env.DB.prepare(
          `INSERT INTO piano_checkins (
            id, piano_id, user_uid, actor_hash, display_name, user_photo_url,
            piece_played, note, played_at, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          `ck-${crypto.randomUUID().slice(0, 12)}`,
          item.pianoId,
          authUser.uid,
          actorHash,
          authUser.displayName,
          authUser.photoUrl,
          item.piecePlayed || null,
          item.note || null,
          item.playedAt,
          now
        )
      );
    }
  }

  if (ops.length > 0) {
    // Batch statements in chunks of 40 for D1 limits
    for (let i = 0; i < ops.length; i += 40) {
      await c.env.DB.batch(ops.slice(i, i + 40));
    }
  }

  const { results } = await c.env.DB.prepare(
    'SELECT id, piano_id, user_uid, display_name, user_photo_url, piece_played, note, played_at, created_at FROM piano_checkins WHERE user_uid = ? ORDER BY played_at DESC LIMIT 500'
  )
    .bind(authUser.uid)
    .all<CheckinRow>();

  return c.json({
    mergedCount: ops.length,
    checkins: (results ?? []).map(rowToCheckin),
  });
});

// Delete one of the authenticated user's own check-ins
app.delete('/api/me/checkins/:checkinId', async (c) => {
  const authUser = await getOptionalAuthUser(c);
  if (!authUser) {
    return c.json({ error: 'Authentication required' }, 401);
  }

  const checkinId = c.req.param('checkinId');
  await c.env.DB.prepare('DELETE FROM piano_checkins WHERE id = ? AND user_uid = ?')
    .bind(checkinId, authUser.uid)
    .run();

  return c.json({ ok: true });
});

// Isolate-level short cache for reverse geocoding to respect OSM Nominatim rate limits
const geocodeCache = new Map<string, { ts: number; body: Record<string, unknown> }>();

// Lightweight free reverse geocoding proxy for "+ Add Piano" pin drop (IP rate-limited + cached)
app.get('/api/geocode/reverse', async (c) => {
  const lat = Number(c.req.query('lat'));
  const lng = Number(c.req.query('lng'));
  if (
    Number.isNaN(lat) ||
    Number.isNaN(lng) ||
    lat < -85 ||
    lat > 85 ||
    lng < -180 ||
    lng > 180
  ) {
    return c.json({ error: 'Valid lat and lng are required' }, 400);
  }

  const cacheKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  const hit = geocodeCache.get(cacheKey);
  if (hit && Date.now() - hit.ts < 3600_000) {
    return c.json(hit.body);
  }

  const ipHash = await getIpHash(c);
  const limit = await checkRateLimit(c.env.DB, `geocode:${ipHash}`, 30, 300);
  if (!limit.allowed) {
    return c.json({ ok: false, error: 'Rate limit reached' }, 429);
  }

  try {
    const resp = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
      {
        signal: AbortSignal.timeout(4000),
        headers: {
          'User-Agent': 'PublicPianoMap/1.0 (https://github.com/noworneverev/public-piano-map)',
          'Accept-Language': 'en,ja,zh-TW',
        },
      }
    );
    if (!resp.ok) {
      return c.json({ ok: false });
    }
    const data = (await resp.json()) as {
      display_name?: string;
      name?: string;
      address?: Record<string, string>;
    };
    const addr = data.address ?? {};
    const countryCode = (addr.country_code ?? 'ZZ').toUpperCase();
    const country = addr.country ?? '';
    const city =
      addr.city ?? addr.town ?? addr.village ?? addr.municipality ?? addr.state ?? '';
    const district = addr.suburb ?? addr.city_district ?? addr.neighbourhood ?? null;
    const timezone = guessTimezone(countryCode, lng);

    const payload = {
      ok: true,
      suggestedName: data.name || addr.station || addr.building || addr.mall || '',
      address: data.display_name ?? '',
      countryCode,
      country,
      city,
      district,
      timezone,
    };
    if (geocodeCache.size > 400) geocodeCache.clear();
    geocodeCache.set(cacheKey, { ts: Date.now(), body: payload });
    return c.json(payload);
  } catch {
    return c.json({ ok: false });
  }
});

function guessTimezone(countryCode: string, lng: number): string {
  const map: Record<string, string> = {
    JP: 'Asia/Tokyo',
    TW: 'Asia/Taipei',
    KR: 'Asia/Seoul',
    HK: 'Asia/Hong_Kong',
    SG: 'Asia/Singapore',
    GB: 'Europe/London',
    FR: 'Europe/Paris',
    DE: 'Europe/Berlin',
    AT: 'Europe/Vienna',
    CH: 'Europe/Zurich',
    NL: 'Europe/Amsterdam',
    CZ: 'Europe/Prague',
    IT: 'Europe/Rome',
    ES: 'Europe/Madrid',
  };
  if (map[countryCode]) return map[countryCode];
  if (countryCode === 'US' || countryCode === 'CA') {
    if (lng < -115) return 'America/Los_Angeles';
    if (lng < -100) return 'America/Denver';
    if (lng < -85) return 'America/Chicago';
    return 'America/New_York';
  }
  if (countryCode === 'AU') {
    return lng > 138 ? 'Australia/Sydney' : 'Australia/Perth';
  }
  return 'UTC';
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeJsonLd(obj: unknown): string {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function safeOgImageUrl(raw: string | null, reqUrl: string): string {
  const fallback = 'https://noworneverev.github.io/public-piano-map/og-image.png';
  if (!raw) return fallback;
  try {
    const parsed = new URL(raw, reqUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // ignore malformed URL
  }
  return fallback;
}

// Dynamic Open Graph meta injection for ALL 9,300+ shared piano links (/p/:slug)
app.get('/p/:slug', async (c) => {
  await ensureInitialized(c.env.DB);
  const slug = c.req.param('slug');
  const row = await c.env.DB.prepare('SELECT * FROM pianos WHERE slug = ? OR id = ? LIMIT 1')
    .bind(slug, slug)
    .first<PianoRow>();

  let piano: Piano | null = row ? rowToPiano(row) : null;
  if (!piano) {
    const baseIdx = await getBaseDatasetIndex(c.req.url, c.env.ASSETS);
    piano = baseIdx.bySlug.get(slug) ?? baseIdx.byId.get(slug) ?? null;
  }

  if (!c.env.ASSETS) {
    return c.redirect(`/?p=${encodeURIComponent(slug)}`);
  }

  const indexReq = new Request(new URL('/index.html', c.req.url));
  const assetRes = await c.env.ASSETS.fetch(indexReq);
  if (!piano || !assetRes.ok) {
    return assetRes;
  }

  const title = `${piano.name} — Public Piano Map`;
  const desc = [
    `${piano.city}, ${piano.country}`,
    piano.brand ? `${piano.brand}${piano.model ? ` ${piano.model}` : ''}` : piano.pianoType,
    piano.microLocation || piano.address,
  ]
    .filter(Boolean)
    .join(' · ');

  const pageUrl = new URL(`/p/${encodeURIComponent(piano.slug)}`, c.req.url).toString();
  const ogImage = safeOgImageUrl(piano.photoUrl, c.req.url);

  const placeLd = safeJsonLd({
    '@context': 'https://schema.org',
    '@type': 'Place',
    name: piano.name,
    alternateName: piano.nameEn ?? undefined,
    description: desc,
    url: pageUrl,
    image: ogImage,
    geo: {
      '@type': 'GeoCoordinates',
      latitude: piano.lat,
      longitude: piano.lng,
    },
    address: {
      '@type': 'PostalAddress',
      streetAddress: piano.address || piano.microLocation || undefined,
      addressLocality: piano.city,
      addressCountry: piano.countryCode,
    },
  });

  let html = await assetRes.text();
  html = html
    .replace(/<title>.*?<\/title>/i, `<title>${escapeHtml(title)}</title>`)
    .replace(
      /<meta property="og:title" content=".*?" \/>/i,
      `<meta property="og:title" content="${escapeHtml(title)}" />`
    )
    .replace(
      /<meta property="og:description" content=".*?" \/>/i,
      `<meta property="og:description" content="${escapeHtml(desc)}" />`
    )
    .replace(
      /<meta property="og:url" content=".*?" \/>/i,
      `<meta property="og:url" content="${escapeHtml(pageUrl)}" />`
    )
    .replace(
      /<meta property="og:image" content=".*?" \/>/i,
      `<meta property="og:image" content="${escapeHtml(ogImage)}" />`
    )
    .replace(
      /<meta name="twitter:title" content=".*?" \/>/i,
      `<meta name="twitter:title" content="${escapeHtml(title)}" />`
    )
    .replace(
      /<meta name="twitter:description" content=".*?" \/>/i,
      `<meta name="twitter:description" content="${escapeHtml(desc)}" />`
    )
    .replace(
      '</head>',
      `  <script type="application/ld+json">${placeLd}</script>\n  </head>`
    );

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=60',
    },
  });
});

export default app;

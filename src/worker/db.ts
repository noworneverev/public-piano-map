import type {
  AccessType,
  IssueTag,
  Piano,
  PianoEditableFields,
  PianoHours,
  PianoRevision,
  PianoRules,
  PianoStatus,
  PianoType,
  RevisionAction,
} from '../shared/types';
import { fromCompactBasePiano, type CompactBasePiano } from '../shared/compact';

export interface PianoRow {
  id: string;
  slug: string;
  name: string;
  name_en: string | null;
  aliases_json: string;
  lat: number;
  lng: number;
  country_code: string;
  country: string;
  city: string;
  district: string | null;
  address: string;
  micro_location: string;
  timezone: string;
  piano_type: string;
  brand: string | null;
  model: string | null;
  finish: string | null;
  status: string;
  condition_rating: number | null;
  condition_notes: string | null;
  issue_tags_json: string;
  is_indoor: number;
  access_type: string;
  rules_json: string;
  hours_json: string;
  photo_url: string | null;
  source_url: string | null;
  verified_count: number;
  last_verified_at: string | null;
  created_at: string;
  updated_at: string;
  version: number;
}

export interface RevisionRow {
  id: string;
  piano_id: string;
  version: number;
  action: string;
  editor_name: string;
  editor_hash: string;
  summary: string | null;
  changed_fields_json: string;
  before_data_json: string | null;
  after_data_json: string | null;
  created_at: string;
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function rowToPiano(row: PianoRow): Piano {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    nameEn: row.name_en,
    aliases: safeJsonParse<string[]>(row.aliases_json, []),
    lat: Number(row.lat),
    lng: Number(row.lng),
    countryCode: row.country_code,
    country: row.country,
    city: row.city,
    district: row.district,
    address: row.address,
    microLocation: row.micro_location,
    timezone: row.timezone,
    pianoType: row.piano_type as PianoType,
    brand: row.brand,
    model: row.model,
    finish: row.finish,
    status: row.status as PianoStatus,
    conditionRating: row.condition_rating !== null ? Number(row.condition_rating) : null,
    conditionNotes: row.condition_notes,
    issueTags: safeJsonParse<IssueTag[]>(row.issue_tags_json, []),
    isIndoor: Boolean(row.is_indoor),
    accessType: row.access_type as AccessType,
    rules: safeJsonParse<PianoRules>(row.rules_json, {
      timeLimitMinutes: null,
      duetAllowed: null,
      otherInstrumentsAllowed: null,
      singingAllowed: null,
      filmingAllowed: null,
      weatherDependent: false,
      notes: null,
    }),
    hours: safeJsonParse<PianoHours>(row.hours_json, {}),
    photoUrl: row.photo_url,
    sourceUrl: row.source_url,
    verifiedCount: Number(row.verified_count ?? 0),
    lastVerifiedAt: row.last_verified_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    version: Number(row.version ?? 1),
  };
}

export function rowToRevision(row: RevisionRow): PianoRevision {
  return {
    id: row.id,
    pianoId: row.piano_id,
    version: Number(row.version),
    action: row.action as RevisionAction,
    editorName: row.editor_name,
    editorHash: row.editor_hash,
    summary: row.summary,
    changedFields: safeJsonParse<string[]>(row.changed_fields_json, []),
    beforeData: safeJsonParse<Record<string, unknown> | null>(row.before_data_json, null),
    afterData: safeJsonParse<Record<string, unknown> | null>(row.after_data_json, null),
    createdAt: row.created_at,
  };
}

export function pickEditableFields(p: Piano): PianoEditableFields {
  return {
    name: p.name,
    nameEn: p.nameEn,
    aliases: p.aliases,
    lat: p.lat,
    lng: p.lng,
    countryCode: p.countryCode,
    country: p.country,
    city: p.city,
    district: p.district,
    address: p.address,
    microLocation: p.microLocation,
    timezone: p.timezone,
    pianoType: p.pianoType,
    brand: p.brand,
    model: p.model,
    finish: p.finish,
    status: p.status,
    conditionRating: p.conditionRating,
    conditionNotes: p.conditionNotes,
    issueTags: p.issueTags,
    isIndoor: p.isIndoor,
    accessType: p.accessType,
    rules: p.rules,
    hours: p.hours,
    photoUrl: p.photoUrl,
    sourceUrl: p.sourceUrl,
  };
}

export function computeChangedFields(
  before: PianoEditableFields,
  after: PianoEditableFields
): string[] {
  const keys = Object.keys(before) as (keyof PianoEditableFields)[];
  const changed: string[] = [];
  for (const key of keys) {
    if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
      changed.push(key);
    }
  }
  return changed;
}

export function slugify(input: string, city?: string): string {
  const base = `${city ? `${city}-` : ''}${input}`
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);

  if (base.length >= 4) {
    return base;
  }
  return `piano-${crypto.randomUUID().slice(0, 8)}`;
}

export async function sha256Short(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray
    .slice(0, 6)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// In-memory isolate cache for the static baseline dataset (/data/pianos-base.json)
export interface BaseDatasetIndex {
  version: string;
  all: Piano[];
  byId: Map<string, Piano>;
  bySlug: Map<string, Piano>;
}

let cachedBaseIndex: BaseDatasetIndex | null = null;

export async function getBaseDatasetIndex(
  reqUrl: string,
  assets?: Fetcher
): Promise<BaseDatasetIndex> {
  if (cachedBaseIndex) return cachedBaseIndex;

  const empty: BaseDatasetIndex = {
    version: '0',
    all: [],
    byId: new Map(),
    bySlug: new Map(),
  };

  try {
    const assetUrl = new URL('/data/pianos-base.json', reqUrl);
    const res = assets
      ? await assets.fetch(new Request(assetUrl))
      : await fetch(assetUrl);

    if (!res.ok) return empty;
    const json = (await res.json()) as {
      version?: string;
      pianos?: CompactBasePiano[];
    };
    const all = (json.pianos ?? []).map(fromCompactBasePiano);
    const byId = new Map<string, Piano>();
    const bySlug = new Map<string, Piano>();
    for (const p of all) {
      byId.set(p.id, p);
      bySlug.set(p.slug, p);
    }
    cachedBaseIndex = {
      version: json.version ?? '1',
      all,
      byId,
      bySlug,
    };
    return cachedBaseIndex;
  } catch {
    return empty;
  }
}

export function syntheticBaselineRevision(p: Piano): PianoRevision {
  return {
    id: `rev-base-${p.id}`,
    pianoId: p.id,
    version: 1,
    action: 'create',
    editorName: p.id.startsWith('op-') ? 'Open Data Atlas (CC0)' : 'Atlas Curators',
    editorHash: 'atlas0000001',
    summary: p.id.startsWith('op-')
      ? 'Imported from CC0 global public piano open data'
      : 'Initial curated flagship entry',
    changedFields: [],
    beforeData: null,
    afterData: pickEditableFields(p) as unknown as Record<string, unknown>,
    createdAt: p.createdAt,
  };
}

let initializedIsolate = false;

export async function ensureInitialized(db: D1Database): Promise<void> {
  if (initializedIsolate) return;

  // Fast-path: in production where D1 migrations 0001–0003 are already applied,
  // avoid running a 15-statement DDL batch on every Worker isolate cold start!
  try {
    const check = await db
      .prepare(
        "SELECT COUNT(*) as cnt FROM sqlite_master WHERE type = 'table' AND name IN ('pianos', 'piano_revisions', 'rate_limits', 'meta_state', 'piano_photos', 'users', 'piano_checkins')"
      )
      .first<{ cnt: number }>();
    if ((check?.cnt ?? 0) >= 7) {
      initializedIsolate = true;
      return;
    }
  } catch {
    // Fall through to full schema creation
  }

  await db.batch([
    db.prepare(`
      CREATE TABLE IF NOT EXISTS pianos (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        name_en TEXT,
        aliases_json TEXT NOT NULL DEFAULT '[]',
        lat REAL NOT NULL,
        lng REAL NOT NULL,
        country_code TEXT NOT NULL DEFAULT 'ZZ',
        country TEXT NOT NULL,
        city TEXT NOT NULL,
        district TEXT,
        address TEXT NOT NULL DEFAULT '',
        micro_location TEXT NOT NULL DEFAULT '',
        timezone TEXT NOT NULL DEFAULT 'UTC',
        piano_type TEXT NOT NULL DEFAULT 'upright',
        brand TEXT,
        model TEXT,
        finish TEXT,
        status TEXT NOT NULL DEFAULT 'active',
        condition_rating INTEGER,
        condition_notes TEXT,
        issue_tags_json TEXT NOT NULL DEFAULT '[]',
        is_indoor INTEGER NOT NULL DEFAULT 1,
        access_type TEXT NOT NULL DEFAULT 'free',
        rules_json TEXT NOT NULL DEFAULT '{}',
        hours_json TEXT NOT NULL DEFAULT '{}',
        photo_url TEXT,
        source_url TEXT,
        verified_count INTEGER NOT NULL DEFAULT 0,
        last_verified_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1
      )
    `),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_pianos_slug ON pianos(slug)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_pianos_updated_at ON pianos(updated_at DESC)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_pianos_status ON pianos(status)`),
    db.prepare(`
      CREATE TABLE IF NOT EXISTS piano_revisions (
        id TEXT PRIMARY KEY,
        piano_id TEXT NOT NULL,
        version INTEGER NOT NULL,
        action TEXT NOT NULL,
        editor_name TEXT NOT NULL DEFAULT 'Anonymous Pianist',
        editor_hash TEXT NOT NULL,
        summary TEXT,
        changed_fields_json TEXT NOT NULL DEFAULT '[]',
        before_data_json TEXT,
        after_data_json TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (piano_id) REFERENCES pianos(id) ON DELETE CASCADE
      )
    `),
    db.prepare(
      `CREATE INDEX IF NOT EXISTS idx_revisions_piano_ver ON piano_revisions(piano_id, version DESC)`
    ),
    db.prepare(`
      CREATE TABLE IF NOT EXISTS rate_limits (
        actor_key TEXT PRIMARY KEY,
        window_start INTEGER NOT NULL,
        request_count INTEGER NOT NULL DEFAULT 0
      )
    `),
    db.prepare(`
      CREATE TABLE IF NOT EXISTS meta_state (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `),
    db.prepare(`
      CREATE TABLE IF NOT EXISTS piano_photos (
        id TEXT PRIMARY KEY,
        piano_id TEXT NOT NULL,
        content_type TEXT NOT NULL,
        size_bytes INTEGER NOT NULL,
        data BLOB NOT NULL,
        caption TEXT,
        uploader_name TEXT NOT NULL DEFAULT 'Anonymous',
        uploader_hash TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    `),
    db.prepare(
      `CREATE INDEX IF NOT EXISTS idx_photos_piano_created ON piano_photos(piano_id, created_at DESC)`
    ),
    db.prepare(`
      CREATE TABLE IF NOT EXISTS users (
        uid TEXT PRIMARY KEY,
        email TEXT,
        display_name TEXT NOT NULL,
        photo_url TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `),
    db.prepare(`
      CREATE TABLE IF NOT EXISTS piano_checkins (
        id TEXT PRIMARY KEY,
        piano_id TEXT NOT NULL,
        user_uid TEXT,
        actor_hash TEXT NOT NULL,
        display_name TEXT NOT NULL DEFAULT 'Anonymous',
        user_photo_url TEXT,
        piece_played TEXT,
        note TEXT,
        played_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    `),
    db.prepare(
      `CREATE INDEX IF NOT EXISTS idx_checkins_user ON piano_checkins(user_uid, played_at DESC)`
    ),
    db.prepare(
      `CREATE INDEX IF NOT EXISTS idx_checkins_piano ON piano_checkins(piano_id, played_at DESC)`
    ),
    db.prepare(
      `INSERT OR IGNORE INTO meta_state (key, value, updated_at) VALUES ('dataset_version', '1', datetime('now'))`
    ),
  ]);

  initializedIsolate = true;
}

export async function materializeBaselineIntoD1(
  db: D1Database,
  base: Piano
): Promise<void> {
  await db.batch([
    db
      .prepare(
        `INSERT OR IGNORE INTO pianos (
          id, slug, name, name_en, aliases_json, lat, lng,
          country_code, country, city, district, address, micro_location, timezone,
          piano_type, brand, model, finish, status, condition_rating, condition_notes,
          issue_tags_json, is_indoor, access_type, rules_json, hours_json,
          photo_url, source_url, verified_count, last_verified_at, created_at, updated_at, version
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
      )
      .bind(
        base.id,
        base.slug,
        base.name,
        base.nameEn,
        JSON.stringify(base.aliases),
        base.lat,
        base.lng,
        base.countryCode,
        base.country,
        base.city,
        base.district,
        base.address,
        base.microLocation,
        base.timezone,
        base.pianoType,
        base.brand,
        base.model,
        base.finish,
        base.status,
        base.conditionRating,
        base.conditionNotes,
        JSON.stringify(base.issueTags),
        base.isIndoor ? 1 : 0,
        base.accessType,
        JSON.stringify(base.rules),
        JSON.stringify(base.hours),
        base.photoUrl,
        base.sourceUrl,
        base.verifiedCount,
        base.lastVerifiedAt,
        base.createdAt,
        base.updatedAt
      ),
    db
      .prepare(
        `INSERT OR IGNORE INTO piano_revisions (
          id, piano_id, version, action, editor_name, editor_hash,
          summary, changed_fields_json, before_data_json, after_data_json, created_at
        ) VALUES (?, ?, 1, 'create', ?, 'atlas0000001', ?, '[]', NULL, ?, ?)`
      )
      .bind(
        `rev-base-${base.id}`,
        base.id,
        base.id.startsWith('op-') ? 'Open Data Atlas (CC0)' : 'Atlas Curators',
        base.id.startsWith('op-')
          ? 'Imported from CC0 global public piano open data'
          : 'Initial curated flagship entry',
        JSON.stringify(pickEditableFields(base)),
        base.createdAt
      ),
  ]);
}

export async function getDatasetVersion(db: D1Database): Promise<string> {
  const row = await db
    .prepare("SELECT value FROM meta_state WHERE key = 'dataset_version'")
    .first<{ value: string }>();
  return row?.value ?? '1';
}

export async function bumpDatasetVersion(db: D1Database): Promise<string> {
  const now = new Date().toISOString();
  const row = await db
    .prepare(
      `INSERT INTO meta_state (key, value, updated_at)
       VALUES ('dataset_version', '2', ?)
       ON CONFLICT(key) DO UPDATE SET
         value = CAST(COALESCE(CAST(meta_state.value AS INTEGER), 1) + 1 AS TEXT),
         updated_at = excluded.updated_at
       RETURNING value`
    )
    .bind(now)
    .first<{ value: string }>();
  return row?.value ?? '2';
}

export async function checkRateLimit(
  db: D1Database,
  actorKey: string,
  maxRequests: number,
  windowSeconds: number
): Promise<{ allowed: boolean; remaining: number }> {
  const nowSec = Math.floor(Date.now() / 1000);
  const cutoff = nowSec - windowSeconds;

  // Atomic single-query rate limit counter (prevents TOCTOU race condition under concurrent bursts)
  const row = await db
    .prepare(
      `INSERT INTO rate_limits (actor_key, window_start, request_count)
       VALUES (?, ?, 1)
       ON CONFLICT(actor_key) DO UPDATE SET
         window_start = CASE WHEN rate_limits.window_start <= ? THEN excluded.window_start ELSE rate_limits.window_start END,
         request_count = CASE WHEN rate_limits.window_start <= ? THEN 1 ELSE rate_limits.request_count + 1 END
       RETURNING request_count`
    )
    .bind(actorKey, nowSec, cutoff, cutoff)
    .first<{ request_count: number }>();

  // Opportunistic expired-row cleanup (~2% of calls) so rate_limits table stays compact forever
  if (Math.random() < 0.02) {
    db.prepare('DELETE FROM rate_limits WHERE window_start < ?')
      .bind(nowSec - 86400)
      .run()
      .catch(() => undefined);
  }

  const count = Number(row?.request_count ?? 1);
  if (count > maxRequests) {
    return { allowed: false, remaining: 0 };
  }
  return { allowed: true, remaining: Math.max(0, maxRequests - count) };
}

export function detectVandalismAttempt(
  before: PianoEditableFields,
  after: PianoEditableFields,
  summary?: string
): string | null {
  const beforeDetailLen =
    (before.microLocation?.length ?? 0) +
    (before.conditionNotes?.length ?? 0) +
    (before.rules.notes?.length ?? 0);
  const afterDetailLen =
    (after.microLocation?.length ?? 0) +
    (after.conditionNotes?.length ?? 0) +
    (after.rules.notes?.length ?? 0);

  if (
    beforeDetailLen > 60 &&
    afterDetailLen < beforeDetailLen * 0.15 &&
    (!summary || summary.length < 8)
  ) {
    return 'Mass removal of location/notes details requires an edit summary explaining why.';
  }

  const suspiciousText = `${after.name} ${after.microLocation} ${after.conditionNotes ?? ''}`;
  if (/(.)\1{14,}/.test(suspiciousText)) {
    return 'Input contains excessive repeated characters.';
  }

  return null;
}

import fs from 'node:fs';
import path from 'node:path';
import { fromCompactBasePiano, type CompactBasePiano } from '../src/shared/compact';

const DATASET_PATH = path.resolve(process.cwd(), 'public/data/pianos-base.json');
const MIN_EXPECTED_PIANOS = 9000;

const VALID_TYPES = new Set(['grand', 'upright', 'digital', 'other']);
const VALID_STATUSES = new Set([
  'active',
  'limited',
  'temporarily_closed',
  'removed',
  'unverified',
]);
const VALID_ACCESS = new Set([
  'free',
  'ticket_gate',
  'purchase_required',
  'reservation',
  'admission_fee',
]);

const tzValidityCache = new Map<string, boolean>();
function isValidTimezone(tz: string): boolean {
  if (tzValidityCache.has(tz)) return tzValidityCache.get(tz)!;
  let ok = false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    ok = true;
  } catch {
    ok = false;
  }
  tzValidityCache.set(tz, ok);
  return ok;
}

function isSafeUrl(url: string | null, allowApiPhoto: boolean): boolean {
  if (url === null) return true;
  if (/^https?:\/\/.+/i.test(url)) return true;
  if (allowApiPhoto && /^\/api\/photos\/[a-z0-9-]+$/i.test(url)) return true;
  return false;
}

function main() {
  if (!fs.existsSync(DATASET_PATH)) {
    console.error(`Dataset file not found: ${DATASET_PATH}`);
    process.exit(1);
  }

  const raw = fs.readFileSync(DATASET_PATH, 'utf8');
  const parsed = JSON.parse(raw) as {
    version?: string;
    count?: number;
    pianos?: CompactBasePiano[];
  };

  if (!Array.isArray(parsed.pianos)) {
    console.error('Dataset JSON missing "pianos" array.');
    process.exit(1);
  }

  const errors: string[] = [];
  if (parsed.pianos.length < MIN_EXPECTED_PIANOS) {
    errors.push(
      `Expected at least ${MIN_EXPECTED_PIANOS} pianos, found ${parsed.pianos.length}`
    );
  }

  const seenIds = new Set<string>();
  const seenSlugs = new Set<string>();
  const countries = new Set<string>();

  for (let i = 0; i < parsed.pianos.length; i++) {
    const p = fromCompactBasePiano(parsed.pianos[i]);
    const prefix = `[#${i} ${p.id || 'no-id'}]`;

    if (!p.id || typeof p.id !== 'string') errors.push(`${prefix} missing id`);
    else if (seenIds.has(p.id)) errors.push(`${prefix} duplicate id`);
    else seenIds.add(p.id);

    if (!p.slug || typeof p.slug !== 'string') errors.push(`${prefix} missing slug`);
    else if (seenSlugs.has(p.slug)) errors.push(`${prefix} duplicate slug: ${p.slug}`);
    else seenSlugs.add(p.slug);

    if (!p.name || p.name.trim().length < 1) errors.push(`${prefix} empty name`);
    if (!p.city || p.city.trim().length < 1) errors.push(`${prefix} empty city`);
    if (!p.country || p.country.trim().length < 1) errors.push(`${prefix} empty country`);

    if (!Number.isFinite(p.lat) || p.lat < -85 || p.lat > 85) {
      errors.push(`${prefix} invalid lat: ${p.lat}`);
    }
    if (!Number.isFinite(p.lng) || p.lng < -180 || p.lng > 180) {
      errors.push(`${prefix} invalid lng: ${p.lng}`);
    }
    if (p.lat === 0 && p.lng === 0) {
      errors.push(`${prefix} Null Island (0, 0) coordinate`);
    }

    if (!/^[A-Z]{2}$/.test(p.countryCode)) {
      errors.push(`${prefix} invalid countryCode: ${p.countryCode}`);
    } else {
      countries.add(p.countryCode);
    }

    if (!isValidTimezone(p.timezone)) {
      errors.push(`${prefix} invalid IANA timezone: ${p.timezone}`);
    }
    if (!VALID_TYPES.has(p.pianoType)) {
      errors.push(`${prefix} invalid pianoType: ${p.pianoType}`);
    }
    if (!VALID_STATUSES.has(p.status)) {
      errors.push(`${prefix} invalid status: ${p.status}`);
    }
    if (!VALID_ACCESS.has(p.accessType)) {
      errors.push(`${prefix} invalid accessType: ${p.accessType}`);
    }
    if (
      p.conditionRating !== null &&
      (!Number.isInteger(p.conditionRating) || p.conditionRating < 1 || p.conditionRating > 5)
    ) {
      errors.push(`${prefix} invalid conditionRating: ${p.conditionRating}`);
    }
    if (!isSafeUrl(p.photoUrl, true)) {
      errors.push(`${prefix} unsafe photoUrl: ${p.photoUrl}`);
    }
    if (!isSafeUrl(p.sourceUrl, false)) {
      errors.push(`${prefix} unsafe sourceUrl: ${p.sourceUrl}`);
    }
  }

  if (errors.length > 0) {
    console.error(`Dataset validation FAILED with ${errors.length} error(s):`);
    for (const err of errors.slice(0, 25)) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
    `Dataset validation OK: ${parsed.pianos.length.toLocaleString()} pianos across ${countries.size} countries (version ${parsed.version ?? 'unknown'}) — 0 errors.`
  );
}

main();

import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { GLOBAL_SEED_PIANOS } from '../src/shared/seedData';

function sqlStr(val: string | null | undefined): string {
  if (val === null || val === undefined) return 'NULL';
  return `'${val.replace(/'/g, "''")}'`;
}

const lines: string[] = [
  '-- Generated seed data for Public Piano Map (62 curated global entries)',
  '',
];

for (const p of GLOBAL_SEED_PIANOS) {
  lines.push(
    `INSERT OR IGNORE INTO pianos (id, slug, name, name_en, aliases_json, lat, lng, country_code, country, city, district, address, micro_location, timezone, piano_type, brand, model, finish, status, condition_rating, condition_notes, issue_tags_json, is_indoor, access_type, rules_json, hours_json, photo_url, source_url, verified_count, last_verified_at, created_at, updated_at, version) VALUES (${[
      sqlStr(p.id),
      sqlStr(p.slug),
      sqlStr(p.name),
      sqlStr(p.nameEn),
      sqlStr(JSON.stringify(p.aliases)),
      p.lat,
      p.lng,
      sqlStr(p.countryCode),
      sqlStr(p.country),
      sqlStr(p.city),
      sqlStr(p.district),
      sqlStr(p.address),
      sqlStr(p.microLocation),
      sqlStr(p.timezone),
      sqlStr(p.pianoType),
      sqlStr(p.brand),
      sqlStr(p.model),
      sqlStr(p.finish),
      sqlStr(p.status),
      p.conditionRating === null ? 'NULL' : p.conditionRating,
      sqlStr(p.conditionNotes),
      sqlStr(JSON.stringify(p.issueTags)),
      p.isIndoor ? 1 : 0,
      sqlStr(p.accessType),
      sqlStr(JSON.stringify(p.rules)),
      sqlStr(JSON.stringify(p.hours)),
      sqlStr(p.photoUrl),
      sqlStr(p.sourceUrl),
      p.verifiedCount,
      sqlStr(p.lastVerifiedAt),
      sqlStr(p.createdAt),
      sqlStr(p.updatedAt),
      p.version,
    ].join(', ')});`
  );
}

const outPath = resolve(process.cwd(), 'migrations/seed.sql');
writeFileSync(outPath, `${lines.join('\n')}\n`, 'utf8');
console.log(`Wrote ${GLOBAL_SEED_PIANOS.length} pianos to ${outPath}`);

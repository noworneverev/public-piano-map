import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { haversineKm } from '../src/shared/hours';
import { GLOBAL_SEED_PIANOS } from '../src/shared/seedData';
import type { CompactBasePiano } from '../src/shared/compact';
import { toCompactBasePiano } from '../src/shared/compact';
import type { Piano, PianoType } from '../src/shared/types';

interface OpenPianoRaw {
  id: string;
  name: string;
  name_en?: string;
  lat: number;
  lon: number;
  city?: string;
  region?: string;
  country?: string;
  vf?: number;
  lp?: number;
  gone?: boolean | number;
  reportedGone?: boolean | number;
  rent?: boolean | number;
  srcs?: Array<{ name?: string; ref?: string; url?: string }>;
}

const COUNTRY_TO_ISO: Record<string, string> = {
  'United States': 'US', Canada: 'CA', 'United Kingdom': 'GB', Japan: 'JP', Germany: 'DE',
  France: 'FR', Australia: 'AU', Italy: 'IT', Spain: 'ES', Austria: 'AT', Singapore: 'SG',
  Switzerland: 'CH', Poland: 'PL', Russia: 'RU', 'New Zealand': 'NZ', Netherlands: 'NL',
  Czechia: 'CZ', 'Czech Republic': 'CZ', Brazil: 'BR', 'South Korea': 'KR', Belgium: 'BE',
  Ukraine: 'UA', Ireland: 'IE', China: 'CN', Israel: 'IL', Sweden: 'SE', Norway: 'NO',
  Denmark: 'DK', Finland: 'FI', Portugal: 'PT', Hungary: 'HU', Greece: 'GR', Romania: 'RO',
  Mexico: 'MX', Argentina: 'AR', Chile: 'CL', Colombia: 'CO', India: 'IN', Thailand: 'TH',
  Malaysia: 'MY', Indonesia: 'ID', Philippines: 'PH', Vietnam: 'VN', Taiwan: 'TW',
  'Hong Kong': 'HK', Macau: 'MO', Turkey: 'TR', 'South Africa': 'ZA', Egypt: 'EG',
  Morocco: 'MA', UAE: 'AE', 'United Arab Emirates': 'AE', Qatar: 'QA', 'Saudi Arabia': 'SA',
  Slovakia: 'SK', Croatia: 'HR', Slovenia: 'SI', Serbia: 'RS', Bulgaria: 'BG', Estonia: 'EE',
  Latvia: 'LV', Lithuania: 'LT', Luxembourg: 'LU', Iceland: 'IS', Belarus: 'BY', Georgia: 'GE',
  Armenia: 'AM', Kazakhstan: 'KZ', Peru: 'PE', Ecuador: 'EC', Uruguay: 'UY', 'Costa Rica': 'CR',
  Panama: 'PA', 'Puerto Rico': 'PR', Malta: 'MT', Cyprus: 'CY', Lebanon: 'LB', Jordan: 'JO',
  Kenya: 'KE', Nigeria: 'NG', Tunisia: 'TN', Cuba: 'CU', 'Dominican Republic': 'DO',
  Guatemala: 'GT', Bolivia: 'BO', Paraguay: 'PY', Venezuela: 'VE', Pakistan: 'PK',
  Bangladesh: 'BD', 'Sri Lanka': 'LK', Nepal: 'NP', Cambodia: 'KH', Laos: 'LA', Myanmar: 'MM',
  Mongolia: 'MN', Uzbekistan: 'UZ', Azerbaijan: 'AZ', Albania: 'AL', 'Bosnia and Herzegovina': 'BA',
  Montenegro: 'ME', 'North Macedonia': 'MK', Moldova: 'MD', Andorra: 'AD', Monaco: 'MC',
  Liechtenstein: 'LI', 'San Marino': 'SM',
};

const COUNTRY_DEFAULT_TZ: Record<string, string> = {
  JP: 'Asia/Tokyo', TW: 'Asia/Taipei', KR: 'Asia/Seoul', HK: 'Asia/Hong_Kong', MO: 'Asia/Macau',
  SG: 'Asia/Singapore', CN: 'Asia/Shanghai', MY: 'Asia/Kuala_Lumpur', TH: 'Asia/Bangkok',
  VN: 'Asia/Ho_Chi_Minh', PH: 'Asia/Manila', IN: 'Asia/Kolkata', IL: 'Asia/Jerusalem',
  AE: 'Asia/Dubai', QA: 'Asia/Qatar', TR: 'Europe/Istanbul',
  GB: 'Europe/London', IE: 'Europe/Dublin', PT: 'Europe/Lisbon', IS: 'Atlantic/Reykjavik',
  FR: 'Europe/Paris', DE: 'Europe/Berlin', IT: 'Europe/Rome', ES: 'Europe/Madrid',
  AT: 'Europe/Vienna', CH: 'Europe/Zurich', NL: 'Europe/Amsterdam', BE: 'Europe/Brussels',
  LU: 'Europe/Luxembourg', PL: 'Europe/Warsaw', CZ: 'Europe/Prague', SK: 'Europe/Bratislava',
  HU: 'Europe/Budapest', SE: 'Europe/Stockholm', NO: 'Europe/Oslo', DK: 'Europe/Copenhagen',
  HR: 'Europe/Zagreb', SI: 'Europe/Ljubljana', RS: 'Europe/Belgrade',
  FI: 'Europe/Helsinki', GR: 'Europe/Athens', RO: 'Europe/Bucharest', BG: 'Europe/Sofia',
  UA: 'Europe/Kyiv', EE: 'Europe/Tallinn', LV: 'Europe/Riga', LT: 'Europe/Vilnius',
  NZ: 'Pacific/Auckland', ZA: 'Africa/Johannesburg', EG: 'Africa/Cairo', MA: 'Africa/Casablanca',
  AR: 'America/Argentina/Buenos_Aires', CL: 'America/Santiago', CO: 'America/Bogota',
  PE: 'America/Lima', UY: 'America/Montevideo', CR: 'America/Costa_Rica', PA: 'America/Panama',
};

function resolveTimezone(iso: string, lat: number, lng: number): string {
  if (COUNTRY_DEFAULT_TZ[iso]) return COUNTRY_DEFAULT_TZ[iso];
  if (iso === 'US' || iso === 'CA') {
    if (lng < -150) return 'Pacific/Honolulu';
    if (lng < -130) return 'America/Anchorage';
    if (lng < -114.5) return iso === 'CA' ? 'America/Vancouver' : 'America/Los_Angeles';
    if (lng < -102) return iso === 'CA' ? 'America/Edmonton' : 'America/Denver';
    if (lng < -85.5) return iso === 'CA' ? 'America/Winnipeg' : 'America/Chicago';
    if (lng < -67) return iso === 'CA' ? 'America/Toronto' : 'America/New_York';
    return 'America/Halifax';
  }
  if (iso === 'AU') {
    if (lng < 129) return 'Australia/Perth';
    if (lng < 141) return lat > -26 ? 'Australia/Darwin' : 'Australia/Adelaide';
    return lat < -36 ? 'Australia/Melbourne' : lat > -29 ? 'Australia/Brisbane' : 'Australia/Sydney';
  }
  if (iso === 'BR') {
    if (lng < -60) return 'America/Manaus';
    return 'America/Sao_Paulo';
  }
  if (iso === 'MX') {
    if (lng < -106) return 'America/Tijuana';
    return 'America/Mexico_City';
  }
  if (iso === 'RU') {
    if (lng < 45) return 'Europe/Moscow';
    if (lng < 75) return 'Asia/Yekaterinburg';
    if (lng < 105) return 'Asia/Novosibirsk';
    return 'Asia/Vladivostok';
  }
  if (iso === 'ID') {
    if (lng < 115) return 'Asia/Jakarta';
    if (lng < 125) return 'Asia/Makassar';
    return 'Asia/Jayapura';
  }
  return 'UTC';
}

function makeSlug(name: string, city: string, fallbackId: string, usedSlugs: Set<string>): string {
  const raw = `${city ? `${city}-` : ''}${name}`
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56);

  let candidate = raw.length >= 4 ? raw : `piano-${fallbackId}`;
  if (!usedSlugs.has(candidate)) {
    usedSlugs.add(candidate);
    return candidate;
  }
  candidate = `${candidate}-${fallbackId.slice(0, 5)}`;
  let n = 2;
  while (usedSlugs.has(candidate)) {
    candidate = `${candidate}-${n++}`;
  }
  usedSlugs.add(candidate);
  return candidate;
}

function inferPianoType(text: string): PianoType {
  const lower = text.toLowerCase();
  if (/\bgrand\b|baby grand|concert grand|グランド|flügel|fluegel|平台鋼琴|平台琴|그랜드/i.test(lower)) {
    return 'grand';
  }
  if (/\bdigital\b|\belectric\b|keyboard|clavinova|電子ピアノ|電鋼琴/i.test(lower)) {
    return 'digital';
  }
  return 'upright';
}

function inferIsIndoor(text: string): boolean {
  const outdoorRe = /\b(park|plaza|square|garden|gardens|beach|promenade|boardwalk|courtyard|terrace|pavilion|pier|outdoor|street corner|botanical)\b|公園|広場|廣場|步道|海濱|草地/i;
  const indoorRe = /\b(station|airport|terminal|mall|centre|center|hospital|library|university|college|hotel|hall|museum|lobby|arcade|gallery|building|cafe|coffee|bar|pub|restaurant|shop|store|market|concourse|gare|bahnhof|hauptbahnhof|centraal|flughafen|aeroport)\b|駅|空港|ビル|地下|館|廳|站|機場|百貨|商場|醫院|大學|學校|飯店|酒店/i;
  if (indoorRe.test(text)) return true;
  if (outdoorRe.test(text)) return false;
  return true;
}

function pickOfficialSourceUrl(srcs?: Array<{ name?: string; url?: string }>): string | null {
  if (!srcs || srcs.length === 0) return null;
  for (const s of srcs) {
    if (!s.url || !/^https?:\/\//i.test(s.url)) continue;
    // Prefer authoritative official rail/venue/municipal URLs over aggregator links
    if (/pianos\.pub|openpianos\.net/i.test(s.url)) continue;
    return s.url;
  }
  return null;
}

function clampTimestamp(ms: number | undefined, nowMs: number): string | null {
  if (!ms || !Number.isFinite(ms) || ms < 1262304000000) return null; // < 2010
  const safe = Math.min(ms, nowMs);
  return new Date(safe).toISOString();
}

function normalizeForDupe(str: string): string {
  return str
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]+/g, '');
}

function isAirportOrStation(str: string): boolean {
  return /airport|terminal|空港|機場|station|gare|bahnhof|centraal|駅|車站|火車站/i.test(str);
}

// Simple spatial grid hash (~0.01 deg ≈ 1.1km cells) for O(N) fast deduplication
class SpatialIndex {
  private cells = new Map<string, Piano[]>();
  private cellSize = 0.01;

  private key(lat: number, lng: number): string {
    return `${Math.floor(lat / this.cellSize)}:${Math.floor(lng / this.cellSize)}`;
  }

  insert(p: Piano) {
    const k = this.key(p.lat, p.lng);
    const list = this.cells.get(k);
    if (list) list.push(p);
    else this.cells.set(k, [p]);
  }

  nearby(lat: number, lng: number): Piano[] {
    const r = Math.floor(lat / this.cellSize);
    const c = Math.floor(lng / this.cellSize);
    const out: Piano[] = [];
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const list = this.cells.get(`${r + dr}:${c + dc}`);
        if (list) out.push(...list);
      }
    }
    return out;
  }
}

function main() {
  const scratchPath = resolve(
    'C:/Users/n9102/.gemini/antigravity/brain/0452f66b-9e26-4fe7-a5ca-a77f5de31e25/scratch/openpianos.json'
  );
  const rawList = JSON.parse(readFileSync(scratchPath, 'utf8')) as OpenPianoRaw[];
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const usedSlugs = new Set<string>();
  const spatial = new SpatialIndex();
  const finalPianos: Piano[] = [];

  // 1. Insert our 62 ultra-curated flagship pianos first so they always take precedence
  for (const curated of GLOBAL_SEED_PIANOS) {
    const clone: Piano = {
      ...curated,
      aliases: [...curated.aliases],
      issueTags: [...curated.issueTags],
      rules: { ...curated.rules },
      hours: { ...curated.hours },
    };
    usedSlugs.add(clone.slug);
    spatial.insert(clone);
    finalPianos.push(clone);
  }

  // Sort OpenPianos raw records by richness: verified first, has name_en, more sources, newer lp
  const sortedRaw = [...rawList].sort((a, b) => {
    const scoreA =
      (a.vf ? 50 : 0) +
      (a.name_en ? 15 : 0) +
      Math.min(20, (a.srcs?.length ?? 0) * 3) +
      (a.lp ? Math.min(20, (a.lp - 1500000000000) / 15000000000) : 0);
    const scoreB =
      (b.vf ? 50 : 0) +
      (b.name_en ? 15 : 0) +
      Math.min(20, (b.srcs?.length ?? 0) * 3) +
      (b.lp ? Math.min(20, (b.lp - 1500000000000) / 15000000000) : 0);
    return scoreB - scoreA;
  });

  let mergedCount = 0;
  let skippedNoise = 0;
  let addedFromOpen = 0;

  for (const raw of sortedRaw) {
    if (!raw.name || typeof raw.lat !== 'number' || typeof raw.lon !== 'number') {
      skippedNoise++;
      continue;
    }
    if (Math.abs(raw.lat) > 85 || Math.abs(raw.lon) > 180 || (raw.lat === 0 && raw.lon === 0)) {
      skippedNoise++;
      continue;
    }
    // Skip paid rental practice studios explicitly tagged `rent`
    if (raw.rent) {
      skippedNoise++;
      continue;
    }

    const name = raw.name.trim();
    const nameEn = raw.name_en?.trim() || null;
    if (name.length < 2) {
      skippedNoise++;
      continue;
    }

    const combinedName = `${name} ${nameEn ?? ''}`;
    const rawNorm = normalizeForDupe(name);
    const rawEnNorm = nameEn ? normalizeForDupe(nameEn) : '';
    const isTransit = isAirportOrStation(combinedName);

    // Check spatial neighbors for duplicates
    const neighbors = spatial.nearby(raw.lat, raw.lon);
    let duplicateTarget: Piano | null = null;

    for (const existing of neighbors) {
      const distKm = haversineKm(raw.lat, raw.lon, existing.lat, existing.lng);
      const isFlagship = !existing.id.startsWith('op-');

      // Very close pins (< 55m) are almost always duplicate sightings of the same piano
      if (distKm < 0.055) {
        duplicateTarget = existing;
        break;
      }

      // Flagship curated stations/airports absorb nearby duplicates within 450m
      if (isFlagship && distKm < 0.45) {
        const exNames = normalizeForDupe(`${existing.name} ${existing.nameEn ?? ''} ${existing.aliases.join(' ')}`);
        if (
          distKm < 0.2 ||
          (rawNorm.length >= 3 && exNames.includes(rawNorm)) ||
          (rawEnNorm.length >= 4 && exNames.includes(rawEnNorm)) ||
          (isTransit && isAirportOrStation(`${existing.name} ${existing.nameEn ?? ''}`))
        ) {
          duplicateTarget = existing;
          break;
        }
      }

      // Within 350m, merge if names match substantially (e.g. "Haneda Airport" & "羽田空港")
      if (distKm < 0.35) {
        const exNorm = normalizeForDupe(existing.name);
        const exEnNorm = existing.nameEn ? normalizeForDupe(existing.nameEn) : '';
        if (
          (rawNorm && (rawNorm === exNorm || rawNorm === exEnNorm)) ||
          (rawEnNorm && (rawEnNorm === exNorm || rawEnNorm === exEnNorm)) ||
          (rawNorm.length >= 5 && exNorm.includes(rawNorm)) ||
          (exNorm.length >= 5 && rawNorm.includes(exNorm))
        ) {
          duplicateTarget = existing;
          break;
        }
      }
    }

    if (duplicateTarget) {
      mergedCount++;
      // Enrich target aliases with alternate language name if new
      const extraAliases = [name, nameEn].filter(
        (v): v is string =>
          Boolean(v) &&
          v !== duplicateTarget!.name &&
          v !== duplicateTarget!.nameEn &&
          !duplicateTarget!.aliases.includes(v!)
      );
      if (extraAliases.length > 0 && duplicateTarget.aliases.length < 16) {
        duplicateTarget.aliases.push(...extraAliases.slice(0, 4));
      }
      if (!duplicateTarget.nameEn && nameEn && nameEn !== duplicateTarget.name) {
        duplicateTarget.nameEn = nameEn;
      }
      if (!duplicateTarget.sourceUrl) {
        duplicateTarget.sourceUrl = pickOfficialSourceUrl(raw.srcs);
      }
      continue;
    }

    const country = (raw.country ?? 'Unknown').trim();
    const countryCode = COUNTRY_TO_ISO[country] ?? 'ZZ';
    const city = (raw.city ?? raw.region ?? country).trim();
    const district = raw.region && raw.region !== city ? raw.region.trim() : null;
    const timezone = resolveTimezone(countryCode, raw.lat, raw.lon);
    const id = `op-${raw.id}`;
    const slug = makeSlug(nameEn || name, city, raw.id, usedSlugs);
    const lastVerifiedAt = clampTimestamp(raw.lp, nowMs);
    const isRemoved = Boolean(raw.gone || raw.reportedGone);
    const sourceCount = raw.srcs?.length ?? 1;
    const officialUrl = pickOfficialSourceUrl(raw.srcs);

    const aliases: string[] = [];
    if (nameEn && nameEn !== name) aliases.push(nameEn);
    if (district) aliases.push(district);

    const piano: Piano = {
      id,
      slug,
      name,
      nameEn: nameEn && nameEn !== name ? nameEn : null,
      aliases,
      lat: Number(raw.lat.toFixed(6)),
      lng: Number(raw.lon.toFixed(6)),
      countryCode,
      country,
      city,
      district,
      address: '',
      microLocation: '',
      timezone,
      pianoType: inferPianoType(combinedName),
      brand: null,
      model: null,
      finish: null,
      status: isRemoved ? 'removed' : 'active',
      conditionRating: null,
      conditionNotes: null,
      issueTags: [],
      isIndoor: inferIsIndoor(combinedName),
      accessType: 'free',
      rules: {
        timeLimitMinutes: null,
        duetAllowed: null,
        otherInstrumentsAllowed: null,
        singingAllowed: null,
        filmingAllowed: null,
        weatherDependent: !inferIsIndoor(combinedName),
        notes: null,
      },
      hours: {},
      photoUrl: null,
      sourceUrl: officialUrl,
      verifiedCount: Math.max(1, (raw.vf ? 3 : 0) + Math.min(sourceCount, 12)),
      lastVerifiedAt,
      createdAt: lastVerifiedAt ?? nowIso,
      updatedAt: lastVerifiedAt ?? nowIso,
      version: 1,
    };

    spatial.insert(piano);
    finalPianos.push(piano);
    addedFromOpen++;
  }

  // Sort: flagship curated first (higher verifiedCount & rich microLocation), then verifiedCount desc
  finalPianos.sort((a, b) => {
    const richA = (a.microLocation ? 1000 : 0) + a.verifiedCount;
    const richB = (b.microLocation ? 1000 : 0) + b.verifiedCount;
    return richB - richA;
  });

  const compact: CompactBasePiano[] = finalPianos.map(toCompactBasePiano);

  const outDir = resolve(process.cwd(), 'public/data');
  mkdirSync(outDir, { recursive: true });
  const outPath = resolve(outDir, 'pianos-base.json');
  const payload = JSON.stringify({
    version: '2026.12.18',
    license: 'CC0-1.0',
    count: compact.length,
    pianos: compact,
  });
  writeFileSync(outPath, payload, 'utf8');

  // Print detailed stats
  const byCountry = new Map<string, number>();
  for (const p of finalPianos) {
    if (p.status === 'removed') continue;
    byCountry.set(p.country, (byCountry.get(p.country) ?? 0) + 1);
  }
  const top15 = Array.from(byCountry.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15);

  console.log(`Built global dataset: ${finalPianos.length} pianos (${addedFromOpen} from CC0 + ${GLOBAL_SEED_PIANOS.length} curated, merged ${mergedCount} dupes, skipped ${skippedNoise})`);
  console.log(`Unique countries: ${byCountry.size}`);
  console.log(`Taiwan active: ${byCountry.get('Taiwan') ?? 0} | Japan active: ${byCountry.get('Japan') ?? 0}`);
  console.log(`Top 15 countries:`, JSON.stringify(top15));
  console.log(`Output file size: ${(Buffer.byteLength(payload, 'utf8') / 1024).toFixed(1)} KB -> ${outPath}`);
}

main();

import { computeFreshness, computeOpenState, haversineKm } from '../../shared/hours';
import type { Piano, SearchFilters } from '../../shared/types';

// Pure single-character Simplified Chinese & Japanese Shinjitai -> Canonical Traditional map
const CJK_CANON: Record<string, string> = {
  // Simplified Chinese -> Traditional
  车: '車', 钢: '鋼', 广: '廣', 场: '場', 机: '機', 厅: '廳', 铁: '鐵', 园: '園',
  卫: '衛', 营: '營', 丽: '麗', 岛: '島', 莲: '蓮', 桥: '橋', 东: '東', 华: '華',
  国: '國', 际: '際', 乐: '樂', 馆: '館', 湾: '灣', 门: '門', 开: '開', 关: '關',
  楼: '樓', 层: '層', 区: '區', 滨: '濱', 风: '風', 点: '點', 号: '號', 时: '時',
  间: '間', 进: '進', 验: '驗', 远: '遠', 涩: '澀', 横: '橫', 伦: '倫', 约: '約',
  旧: '舊', 温: '溫', 维: '維', 纳: '納', 苏: '蘇', 尔: '爾', 龙: '龍', 艺: '藝',
  术: '術', 县: '縣', 镇: '鎮', 线: '線',
  // Japanese Shinjitai & Traditional variant unification
  臺: '台', 駅: '站', 広: '廣', 渋: '澀', 澁: '澀', 浜: '濱', 桜: '櫻', 沢: '澤',
  庁: '廳', 楽: '樂', 鉄: '鐵', 県: '縣', 芸: '藝', 学: '學', 売: '賣',
  図: '圖', 辺: '邊', 浅: '淺', 関: '關', 栄: '榮', 豊: '豐', 滝: '瀧',
};

// Katakana to Hiragana conversion
function katakanaToHiragana(str: string): string {
  return str.replace(/[\u30A1-\u30F6]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60)
  );
}

// Compact Hiragana -> Hepburn Romaji converter (includes foreign loanword digraphs like ヴェ/ウィ/ティ/ファ)
const DIGRAPH_ROMAJI: Record<string, string> = {
  きゃ: 'kya', きゅ: 'kyu', きょ: 'kyo', しゃ: 'sha', しゅ: 'shu', しょ: 'sho', しぇ: 'she',
  ちゃ: 'cha', ちゅ: 'chu', ちょ: 'cho', ちぇ: 'che', にゃ: 'nya', にゅ: 'nyu', にょ: 'nyo',
  ひゃ: 'hya', ひゅ: 'hyu', ひょ: 'hyo', みゃ: 'mya', みゅ: 'myu', みょ: 'myo',
  りゃ: 'rya', りゅ: 'ryu', りょ: 'ryo', ぎゃ: 'gya', ぎゅ: 'gyu', ぎょ: 'gyo',
  じゃ: 'ja', じゅ: 'ju', じょ: 'jo', じぇ: 'je', びゃ: 'bya', びゅ: 'byu', びょ: 'byo',
  ぴゃ: 'pya', ぴゅ: 'pyu', ぴょ: 'pyo',
  うぃ: 'wi', うぇ: 'we', うぉ: 'wo',
  ゔぁ: 'va', ゔぃ: 'vi', ゔぇ: 've', ゔぉ: 'vo',
  ふぁ: 'fa', ふぃ: 'fi', ふぇ: 'fe', ふぉ: 'fo',
  てぃ: 'ti', でぃ: 'di', つぁ: 'tsa',
};

const KANA_ROMAJI: Record<string, string> = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo', ゃ: 'ya', ゅ: 'yu', ょ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', を: 'wo', ん: 'n', ゔ: 'v',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
  ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
  ー: '',
};

export function kanaToRomaji(input: string): string {
  const hira = katakanaToHiragana(input);
  let out = '';
  for (let i = 0; i < hira.length; i++) {
    const pair = hira.slice(i, i + 2);
    if (DIGRAPH_ROMAJI[pair]) {
      out += DIGRAPH_ROMAJI[pair];
      i++;
      continue;
    }
    const ch = hira[i];
    if (ch === 'っ' && i + 1 < hira.length) {
      const nextRom = KANA_ROMAJI[hira[i + 1]] ?? '';
      if (nextRom) out += nextRom[0];
      continue;
    }
    out += KANA_ROMAJI[ch] ?? ch;
  }
  return out;
}

export function normalizeSearchText(raw: string): string {
  const base = katakanaToHiragana(raw.normalize('NFKD'))
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  let mapped = '';
  for (const ch of base) {
    mapped += CJK_CANON[ch] ?? ch;
  }

  return mapped.replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}

// Fast bounded Levenshtein distance for typo tolerance
function boundedEditDistance(a: string, b: string, maxDist: number): number {
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  if (a === b) return 0;

  let prev = new Array<number>(b.length + 1);
  let curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > maxDist) return maxDist + 1;
    [prev, curr] = [curr, prev];
  }
  return prev[b.length];
}

interface SearchIndexEntry {
  piano: Piano;
  primaryNorm: string;
  secondaryNorm: string;
  romajiNorm: string;
  tokens: string[];
}

const indexCache = new WeakMap<Piano, SearchIndexEntry>();

function getIndexEntry(piano: Piano): SearchIndexEntry {
  const cached = indexCache.get(piano);
  if (cached) return cached;

  const primaryRaw = [piano.name, piano.nameEn ?? '', ...piano.aliases].join(' ');
  const secondaryRaw = [
    piano.city,
    piano.country,
    piano.countryCode,
    piano.district ?? '',
    piano.address,
    piano.microLocation,
    piano.brand ?? '',
    piano.model ?? '',
    piano.pianoType,
    piano.finish ?? '',
  ].join(' ');

  const primaryNorm = normalizeSearchText(primaryRaw);
  const secondaryNorm = normalizeSearchText(secondaryRaw);
  const romajiNorm = normalizeSearchText(kanaToRomaji(`${primaryRaw} ${secondaryRaw}`));
  const tokens = Array.from(
    new Set(
      `${primaryNorm} ${secondaryNorm} ${romajiNorm}`
        .split(' ')
        .filter((t) => t.length >= 2)
    )
  );

  const entry: SearchIndexEntry = {
    piano,
    primaryNorm,
    secondaryNorm,
    romajiNorm,
    tokens,
  };
  indexCache.set(piano, entry);
  return entry;
}

export function scorePianoMatch(piano: Piano, rawQuery: string): number {
  const qNorm = normalizeSearchText(rawQuery);
  if (!qNorm) return 1;

  const qRomaji = normalizeSearchText(kanaToRomaji(rawQuery));
  const terms = qNorm.split(' ').filter(Boolean);
  const romajiTerms = qRomaji.split(' ').filter(Boolean);
  const entry = getIndexEntry(piano);

  let totalScore = 0;

  // Full phrase bonus
  if (entry.primaryNorm.includes(qNorm)) totalScore += 120;
  else if (entry.secondaryNorm.includes(qNorm)) totalScore += 75;
  else if (qRomaji && entry.romajiNorm.includes(qRomaji)) totalScore += 70;

  // Term-by-term scoring with typo tolerance
  for (let i = 0; i < terms.length; i++) {
    const term = terms[i];
    const rTerm = romajiTerms[i] ?? term;
    let termScore = 0;

    if (entry.primaryNorm.includes(term)) {
      termScore = entry.primaryNorm.startsWith(term) ? 65 : 50;
    } else if (entry.secondaryNorm.includes(term)) {
      termScore = 36;
    } else if (rTerm && entry.romajiNorm.includes(rTerm)) {
      termScore = 32;
    } else if (term.length >= 4) {
      // Typo-tolerant fuzzy match across indexed Latin/Romaji tokens
      const maxDist = term.length >= 7 ? 2 : 1;
      for (const tok of entry.tokens) {
        if (tok.length < 3) continue;
        if (tok.startsWith(term.slice(0, 3)) || Math.abs(tok.length - term.length) <= maxDist) {
          const d = boundedEditDistance(term, tok, maxDist);
          if (d <= maxDist) {
            termScore = Math.max(termScore, d === 1 ? 22 : 14);
            break;
          }
        }
      }
    }

    if (termScore === 0) {
      return 0; // All terms must match (AND semantics)
    }
    totalScore += termScore;
  }

  return totalScore;
}

export interface MapBoundsBox {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface ScoredPiano {
  piano: Piano;
  score: number;
  distanceKm: number | null;
}

export function filterAndRankPianos(
  pianos: Piano[],
  filters: SearchFilters,
  options: {
    bounds?: MapBoundsBox | null;
    userLocation?: { lat: number; lng: number } | null;
    mapCenter?: { lat: number; lng: number } | null;
    playedIds?: Set<string>;
    now?: Date;
  } = {}
): ScoredPiano[] {
  const now = options.now ?? new Date();
  const refPoint = options.userLocation ?? options.mapCenter ?? null;
  const trimmedQuery = filters.query.trim();
  const hasQuery = trimmedQuery.length > 0;
  // When user actively searches or views their personal played map, search globally
  const applyBounds =
    filters.withinBounds && !hasQuery && !filters.playedOnly && Boolean(options.bounds);
  const results: ScoredPiano[] = [];

  for (const piano of pianos) {
    if (filters.playedOnly && (!options.playedIds || !options.playedIds.has(piano.id))) {
      continue;
    }
    if (!filters.includeRemoved && !filters.playedOnly && piano.status === 'removed') continue;

    if (filters.pianoTypes.length > 0 && !filters.pianoTypes.includes(piano.pianoType)) {
      continue;
    }

    if (filters.indoorOnly && !piano.isIndoor) continue;
    if (filters.freeAccessOnly && piano.accessType !== 'free') continue;

    if (applyBounds && options.bounds) {
      const b = options.bounds;
      const inLat = piano.lat >= b.south && piano.lat <= b.north;
      const inLng =
        b.west <= b.east
          ? piano.lng >= b.west && piano.lng <= b.east
          : piano.lng >= b.west || piano.lng <= b.east;
      if (!inLat || !inLng) continue;
    }

    if (filters.verifiedRecentOnly) {
      const freshness = computeFreshness(piano.lastVerifiedAt, now);
      if (freshness !== 'fresh' && freshness !== 'recent') continue;
    }

    if (filters.goodConditionOnly && (piano.conditionRating ?? 0) < 4) continue;

    if (
      filters.allowsEnsemble &&
      piano.rules.duetAllowed !== true &&
      piano.rules.otherInstrumentsAllowed !== true
    ) {
      continue;
    }

    if (filters.allowsFilming && piano.rules.filmingAllowed !== true) continue;

    if (filters.openNow) {
      const openState = computeOpenState(piano.hours, piano.timezone, piano.status, now);
      if (openState.isOpen !== true) continue;
    }

    const score = hasQuery ? scorePianoMatch(piano, trimmedQuery) : 1;
    if (score <= 0) continue;

    const distanceKm = refPoint
      ? haversineKm(refPoint.lat, refPoint.lng, piano.lat, piano.lng)
      : null;

    results.push({ piano, score, distanceKm });
  }

  results.sort((a, b) => {
    if (filters.sortBy === 'distance' && a.distanceKm !== null && b.distanceKm !== null) {
      return a.distanceKm - b.distanceKm;
    }
    if (filters.sortBy === 'freshness') {
      const ta = a.piano.lastVerifiedAt ? Date.parse(a.piano.lastVerifiedAt) : 0;
      const tb = b.piano.lastVerifiedAt ? Date.parse(b.piano.lastVerifiedAt) : 0;
      return tb - ta;
    }
    if (filters.sortBy === 'condition') {
      return (b.piano.conditionRating ?? 0) - (a.piano.conditionRating ?? 0);
    }
    if (filters.sortBy === 'verified') {
      return b.piano.verifiedCount - a.piano.verifiedCount;
    }
    // Relevance: query match score first, then rich curated entries + verified popularity
    if (hasQuery && b.score !== a.score) {
      return b.score - a.score;
    }
    const richA = (a.piano.microLocation ? 100 : 0) + a.piano.verifiedCount;
    const richB = (b.piano.microLocation ? 100 : 0) + b.piano.verifiedCount;
    if (richB !== richA) return richB - richA;
    if (a.distanceKm !== null && b.distanceKm !== null) {
      return a.distanceKm - b.distanceKm;
    }
    return 0;
  });

  return results;
}

export function filterScoredByBounds(
  items: ScoredPiano[],
  bounds: MapBoundsBox | null
): ScoredPiano[] {
  if (!bounds) return items;
  return items.filter(({ piano }) => {
    const inLat = piano.lat >= bounds.south && piano.lat <= bounds.north;
    const inLng =
      bounds.west <= bounds.east
        ? piano.lng >= bounds.west && piano.lng <= bounds.east
        : piano.lng >= bounds.west || piano.lng <= bounds.east;
    return inLat && inLng;
  });
}

export interface PlaceSuggestion {
  id: string;
  label: string;
  sublabel: string;
  lat: number;
  lng: number;
  extent?: [number, number, number, number]; // [west, north, east, south]
}

const photonCache = new Map<string, PlaceSuggestion[]>();

export async function searchWorldwidePlaces(
  query: string,
  signal?: AbortSignal
): Promise<PlaceSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const cacheKey = trimmed.toLowerCase();
  const cached = photonCache.get(cacheKey);
  if (cached) return cached;

  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}&limit=4`;
    const res = await fetch(url, { signal });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      features?: Array<{
        geometry: { coordinates: [number, number] };
        properties: {
          osm_id?: number;
          name?: string;
          city?: string;
          state?: string;
          country?: string;
          osm_value?: string;
          extent?: [number, number, number, number];
        };
      }>;
    };

    const seen = new Set<string>();
    const places: PlaceSuggestion[] = [];
    for (let idx = 0; idx < (data.features ?? []).length; idx++) {
      const f = data.features![idx];
      const p = f.properties;
      if (!p?.name) continue;
      const subParts = [p.city, p.state, p.country].filter(
        (v, i, arr) => v && v !== p.name && arr.indexOf(v) === i
      );
      const sublabel = subParts.join(', ');
      const dedupeKey = `${p.name.toLowerCase()}|${sublabel.toLowerCase()}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      places.push({
        id: `${p.osm_id ?? idx}-${f.geometry.coordinates.join(',')}`,
        label: p.name,
        sublabel,
        lng: f.geometry.coordinates[0],
        lat: f.geometry.coordinates[1],
        extent: p.extent,
      });
    }

    photonCache.set(cacheKey, places);
    return places;
  } catch {
    return [];
  }
}

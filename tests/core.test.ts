import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  computeFreshness,
  computeOpenState,
  formatDistance,
  getLocalTimeParts,
  haversineKm,
} from '../src/shared/hours';
import { pianoCreateSchema, pianoPatchSchema } from '../src/shared/schemas';
import { fromCompactBasePiano, toCompactBasePiano } from '../src/shared/compact';
import {
  filterAndRankPianos,
  filterScoredByBounds,
  kanaToRomaji,
  normalizeSearchText,
  scorePianoMatch,
} from '../src/client/lib/search';
import {
  computeChangedFields,
  detectVandalismAttempt,
  pickEditableFields,
  slugify,
} from '../src/worker/db';
import type { Piano, SearchFilters } from '../src/shared/types';

function makePiano(overrides: Partial<Piano> = {}): Piano {
  return {
    id: 'test-piano-1',
    slug: 'taipei-main-station-piano',
    name: '台北車站 1F 大廳公共鋼琴',
    nameEn: 'Taipei Main Station Lobby Piano',
    aliases: ['北車鋼琴', 'Taipei Station'],
    lat: 25.0478,
    lng: 121.517,
    countryCode: 'TW',
    country: 'Taiwan',
    city: 'Taipei',
    district: 'Zhongzheng',
    address: 'No. 3, Beiping W Rd',
    microLocation: '1F East Gate 2 concourse beside ticketing area',
    timezone: 'Asia/Taipei',
    pianoType: 'grand',
    brand: 'Yamaha',
    model: 'C3',
    finish: 'Polished Ebony',
    status: 'active',
    conditionRating: 5,
    conditionNotes: 'Recently tuned with warm resonance across all registers.',
    issueTags: [],
    isIndoor: true,
    accessType: 'free',
    rules: {
      timeLimitMinutes: 15,
      duetAllowed: true,
      otherInstrumentsAllowed: false,
      singingAllowed: false,
      filmingAllowed: true,
      weatherDependent: false,
      notes: 'Queue neatly beside the stanchions during weekend rush.',
    },
    hours: {
      days: {
        mon: [{ open: '09:00', close: '21:00' }],
        tue: [{ open: '09:00', close: '21:00' }],
        wed: [{ open: '09:00', close: '21:00' }],
        thu: [{ open: '09:00', close: '21:00' }],
        fri: [{ open: '09:00', close: '21:00' }],
        sat: [{ open: '09:00', close: '21:00' }],
        sun: [{ open: '09:00', close: '21:00' }],
      },
    },
    photoUrl: null,
    sourceUrl: 'https://example.org/piano',
    verifiedCount: 12,
    lastVerifiedAt: '2026-04-01T10:00:00.000Z',
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2026-04-01T10:00:00.000Z',
    version: 1,
    ...overrides,
  };
}

const BASE_FILTERS: SearchFilters = {
  query: '',
  openNow: false,
  pianoTypes: [],
  indoorOnly: false,
  freeAccessOnly: false,
  verifiedRecentOnly: false,
  goodConditionOnly: false,
  allowsEnsemble: false,
  allowsFilming: false,
  includeRemoved: false,
  playedOnly: false,
  sortBy: 'relevance',
  withinBounds: false,
};

describe('shared/hours', () => {
  it('handles 24h and closed statuses correctly', () => {
    const now = new Date('2026-01-15T12:00:00Z');
    const open24 = computeOpenState({ is24h: true }, 'Asia/Tokyo', 'active', now);
    assert.equal(open24.isOpen, true);
    assert.equal(open24.todayHoursLabel, '00:00–24:00');

    const removed = computeOpenState({ is24h: true }, 'Asia/Tokyo', 'removed', now);
    assert.equal(removed.isOpen, false);

    const tempClosed = computeOpenState(
      { is24h: true },
      'Asia/Tokyo',
      'temporarily_closed',
      now
    );
    assert.equal(tempClosed.isOpen, false);
  });

  it('evaluates daytime hours and explicit closed days in local timezone', () => {
    const hours = {
      days: {
        mon: [{ open: '10:00', close: '20:00' }],
        tue: [],
      },
    };
    // 2026-01-12 is Monday. 00:30 UTC = 09:30 JST (before opening)
    const beforeOpen = computeOpenState(
      hours,
      'Asia/Tokyo',
      'active',
      new Date('2026-01-12T00:30:00Z')
    );
    assert.equal(beforeOpen.isOpen, false);
    assert.equal(beforeOpen.opensAt, '10:00');

    // 06:00 UTC = 15:00 JST (open)
    const midDay = computeOpenState(
      hours,
      'Asia/Tokyo',
      'active',
      new Date('2026-01-12T06:00:00Z')
    );
    assert.equal(midDay.isOpen, true);
    assert.equal(midDay.closesAt, '20:00');

    // Tuesday 06:00 UTC = 15:00 JST (closed day [])
    const closedTue = computeOpenState(
      hours,
      'Asia/Tokyo',
      'active',
      new Date('2026-01-13T06:00:00Z')
    );
    assert.equal(closedTue.isOpen, false);
    assert.equal(closedTue.todayHoursLabel, null);
  });

  it('supports overnight schedules across midnight spillover', () => {
    const hours = {
      days: {
        fri: [{ open: '18:00', close: '02:00' }],
        sat: [], // Even if Saturday daytime is closed, Friday night runs until Sat 02:00!
      },
    };
    // 2026-01-02 is Friday
    const friNight = computeOpenState(
      hours,
      'UTC',
      'active',
      new Date('2026-01-02T22:30:00Z')
    );
    assert.equal(friNight.isOpen, true);
    assert.equal(friNight.closesAt, '02:00');

    // 2026-01-03 01:15 UTC (Saturday early morning spillover from Friday)
    const satSpillover = computeOpenState(
      hours,
      'UTC',
      'active',
      new Date('2026-01-03T01:15:00Z')
    );
    assert.equal(satSpillover.isOpen, true);
    assert.equal(satSpillover.closesAt, '02:00');

    // 2026-01-03 02:15 UTC (after overnight closing)
    const satAfterClose = computeOpenState(
      hours,
      'UTC',
      'active',
      new Date('2026-01-03T02:15:00Z')
    );
    assert.equal(satAfterClose.isOpen, false);
  });

  it('tracks DST offsets accurately and falls back cleanly on invalid timezones', () => {
    // 15:00 UTC in America/New_York = 10:00 EST (Jan) vs 11:00 EDT (Jul)
    const winter = getLocalTimeParts('America/New_York', new Date('2026-01-15T15:00:00Z'));
    const summer = getLocalTimeParts('America/New_York', new Date('2026-07-15T15:00:00Z'));
    assert.equal(winter.timeLabel, '10:00');
    assert.equal(summer.timeLabel, '11:00');

    const fallback = getLocalTimeParts('Invalid/Zone_Name', new Date('2026-01-15T08:45:00Z'));
    assert.equal(fallback.timeLabel, '08:45 UTC');
  });

  it('computes freshness buckets and geographic distances', () => {
    const now = new Date('2026-06-01T00:00:00Z');
    assert.equal(computeFreshness('2026-05-25T00:00:00Z', now), 'fresh');
    assert.equal(computeFreshness('2026-04-20T00:00:00Z', now), 'recent');
    assert.equal(computeFreshness('2026-02-01T00:00:00Z', now), 'aging');
    assert.equal(computeFreshness('2025-01-01T00:00:00Z', now), 'stale');
    assert.equal(computeFreshness(null, now), 'unknown');

    // Taipei Main Station to Tokyo Station is ~2,100 km
    const km = haversineKm(25.0478, 121.517, 35.6812, 139.7671);
    assert.ok(km > 2050 && km < 2160, `Expected ~2100km, got ${km}`);
    assert.equal(formatDistance(0.142), '140 m');
    assert.equal(formatDistance(3.46), '3.5 km');
    assert.equal(formatDistance(42.8), '43 km');
  });
});

describe('shared/schemas', () => {
  it('applies defaults on create and blocks unsafe URL schemes', () => {
    const ok = pianoCreateSchema.safeParse({
      name: 'Shibuya Street Piano',
      lat: 35.658,
      lng: 139.7016,
      country: 'Japan',
      city: 'Tokyo',
      photoUrl: '/api/photos/abc-123',
    });
    assert.equal(ok.success, true);
    if (ok.success) {
      assert.equal(ok.data.pianoType, 'upright');
      assert.equal(ok.data.status, 'active');
      assert.equal(ok.data.isIndoor, true);
      assert.equal(ok.data.accessType, 'free');
      assert.equal(ok.data.photoUrl, '/api/photos/abc-123');
    }

    const xssPhoto = pianoCreateSchema.safeParse({
      name: 'Evil Piano',
      lat: 35.658,
      lng: 139.7016,
      country: 'Japan',
      city: 'Tokyo',
      photoUrl: 'javascript:alert(1)',
    });
    assert.equal(xssPhoto.success, false);

    const xssSource = pianoCreateSchema.safeParse({
      name: 'Evil Piano',
      lat: 35.658,
      lng: 139.7016,
      country: 'Japan',
      city: 'Tokyo',
      sourceUrl: 'data:text/html,<script>alert(1)</script>',
    });
    assert.equal(xssSource.success, false);
  });

  it('never injects defaults for omitted fields in pianoPatchSchema (#3 regression)', () => {
    const parsed = pianoPatchSchema.safeParse({
      name: 'Renamed Grand Piano',
      summary: 'Correcting venue title',
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.name, 'Renamed Grand Piano');
      assert.equal(parsed.data.summary, 'Correcting venue title');
      assert.equal(parsed.data.pianoType, undefined);
      assert.equal(parsed.data.status, undefined);
      assert.equal(parsed.data.isIndoor, undefined);
      assert.equal(parsed.data.accessType, undefined);
      assert.equal(parsed.data.countryCode, undefined);
      assert.equal(parsed.data.timezone, undefined);
      assert.equal(parsed.data.aliases, undefined);
      assert.equal(parsed.data.issueTags, undefined);
      assert.equal(parsed.data.rules, undefined);
      assert.equal(parsed.data.hours, undefined);
    }
  });
});

describe('shared/compact', () => {
  it('round-trips minimal and rich pianos losslessly', () => {
    const rich = makePiano({
      isIndoor: false,
      accessType: 'ticket_gate',
      issueTags: ['out_of_tune', 'weather_wear'],
      photoUrl: 'https://example.org/p.webp',
    });
    const compactRich = toCompactBasePiano(rich);
    assert.equal(compactRich.in, 0);
    assert.equal(compactRich.pt, 'grand');
    assert.deepEqual(fromCompactBasePiano(compactRich), rich);

    const minimal = makePiano({
      nameEn: null,
      aliases: [],
      district: null,
      address: '',
      microLocation: '',
      pianoType: 'upright',
      brand: null,
      model: null,
      finish: null,
      status: 'active',
      conditionRating: null,
      conditionNotes: null,
      issueTags: [],
      isIndoor: true,
      accessType: 'free',
      rules: {
        timeLimitMinutes: null,
        duetAllowed: null,
        otherInstrumentsAllowed: null,
        singingAllowed: null,
        filmingAllowed: null,
        weatherDependent: false,
        notes: null,
      },
      hours: {},
      photoUrl: null,
      sourceUrl: null,
      lastVerifiedAt: null,
    });
    const compactMin = toCompactBasePiano(minimal);
    assert.equal(compactMin.in, undefined);
    assert.equal(compactMin.pt, undefined);
    assert.equal(compactMin.st, undefined);
    assert.equal(compactMin.ac, undefined);
    assert.deepEqual(fromCompactBasePiano(compactMin), minimal);
  });
});

describe('client/lib/search', () => {
  it('canonicalizes Simplified Chinese, Japanese Shinjitai, and Kana -> Romaji', () => {
    assert.equal(normalizeSearchText('台北车站'), normalizeSearchText('台北車站'));
    assert.equal(normalizeSearchText('廣島'), normalizeSearchText('广岛'));
    assert.equal(normalizeSearchText('広島'), normalizeSearchText('廣島'));
    assert.equal(normalizeSearchText('東京駅'), normalizeSearchText('東京站'));
    assert.equal(normalizeSearchText('渋谷'), normalizeSearchText('澀谷'));
    assert.equal(normalizeSearchText('横浜'), normalizeSearchText('橫濱'));

    assert.equal(kanaToRomaji('シンジュク'), 'shinjuku');
    assert.equal(kanaToRomaji('ヴェネツィア'), 'venetsuia');
    assert.equal(kanaToRomaji('ボストン'), 'bosuton');
    assert.equal(kanaToRomaji('パーティー'), 'pati');
  });

  it('scores multilingual queries and typo tolerance accurately', () => {
    const shinjuku = makePiano({
      id: 'jp-shinjuku',
      name: '東京都庁 展望室おもいでピアノ',
      nameEn: 'Tokyo Metropolitan Government Observatory Piano',
      aliases: ['新宿都廳鋼琴', 'シンジュク'],
      city: 'Tokyo',
      country: 'Japan',
    });

    assert.ok(scorePianoMatch(shinjuku, '東京都廳') > 0);
    assert.ok(scorePianoMatch(shinjuku, 'shinjuku') > 0);
    assert.ok(scorePianoMatch(shinjuku, 'shinjuk') > 0); // 1-edit typo tolerance
    assert.equal(scorePianoMatch(shinjuku, 'shinjuku paris'), 0); // AND semantics
  });

  it('filters bounds cleanly including antimeridian wrap', () => {
    const fiji = makePiano({ id: 'fj', lat: -18.14, lng: 178.44, city: 'Suva' });
    const samoa = makePiano({ id: 'ws', lat: -13.83, lng: -171.76, city: 'Apia' });
    const tokyo = makePiano({ id: 'jp', lat: 35.68, lng: 139.76, city: 'Tokyo' });

    const scored = filterAndRankPianos([fiji, samoa, tokyo], BASE_FILTERS);
    const wrapped = filterScoredByBounds(scored, {
      north: 0,
      south: -30,
      west: 170,
      east: -165,
    });
    assert.deepEqual(
      wrapped.map((x) => x.piano.id).sort(),
      ['fj', 'ws']
    );

    const played = filterAndRankPianos(
      [fiji, samoa, tokyo],
      { ...BASE_FILTERS, playedOnly: true },
      { playedIds: new Set(['jp']) }
    );
    assert.deepEqual(
      played.map((x) => x.piano.id),
      ['jp']
    );
  });
});

describe('worker/db helpers', () => {
  it('blocks vandalism mass-deletion without summary but allows explained edits', () => {
    const original = pickEditableFields(makePiano());
    const wiped = {
      ...original,
      microLocation: '',
      conditionNotes: null,
      rules: { ...original.rules, notes: null },
    };

    assert.ok(detectVandalismAttempt(original, wiped, '') !== null);
    assert.equal(
      detectVandalismAttempt(original, wiped, 'Venue renovated and rules changed'),
      null
    );

    const spam = { ...original, conditionNotes: 'aaaaaaaaaaaaaaaaaaaa' };
    assert.ok(detectVandalismAttempt(original, spam, 'Normal summary') !== null);
  });

  it('detects changed fields and generates clean slugs', () => {
    const a = pickEditableFields(makePiano());
    const b = { ...a, pianoType: 'upright' as const, isIndoor: false };
    assert.deepEqual(computeChangedFields(a, b), ['pianoType', 'isIndoor']);
    assert.equal(slugify('Main Station Lobby', 'Taipei'), 'taipei-main-station-lobby');
    assert.ok(slugify('🎹').startsWith('piano-'));
  });
});

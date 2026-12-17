import type {
  AccessType,
  IssueTag,
  Piano,
  PianoHours,
  PianoRules,
  PianoStatus,
  PianoType,
} from './types';

/**
 * Compact static baseline representation for the 8,500+ global public pianos
 * served from Cloudflare Static Assets CDN ($0 unlimited bandwidth, zero D1 reads).
 * Only non-default fields are serialized to minimize transfer size (~350KB Brotli).
 */
export interface CompactBasePiano {
  i: string; // id
  s: string; // slug
  n: string; // name
  ne?: string; // nameEn
  al?: string[]; // aliases
  la: number; // lat
  ln: number; // lng
  cc: string; // countryCode
  co: string; // country
  ci: string; // city
  di?: string; // district
  ad?: string; // address
  ml?: string; // microLocation
  tz: string; // timezone
  pt?: PianoType; // pianoType (default 'upright')
  br?: string; // brand
  mo?: string; // model
  fi?: string; // finish
  st?: PianoStatus; // status (default 'active')
  cr?: number; // conditionRating
  cn?: string; // conditionNotes
  it?: IssueTag[]; // issueTags
  in?: 0; // isIndoor (default true, only emit 0 when outdoor)
  ac?: AccessType; // accessType (default 'free')
  ru?: Partial<PianoRules>; // rules
  hr?: PianoHours; // hours
  ph?: string; // photoUrl
  su?: string; // sourceUrl
  vc: number; // verifiedCount
  lv?: string; // lastVerifiedAt
  ca: string; // createdAt
  ua: string; // updatedAt
}

export function toCompactBasePiano(p: Piano): CompactBasePiano {
  const c: CompactBasePiano = {
    i: p.id,
    s: p.slug,
    n: p.name,
    la: p.lat,
    ln: p.lng,
    cc: p.countryCode,
    co: p.country,
    ci: p.city,
    tz: p.timezone,
    vc: p.verifiedCount,
    ca: p.createdAt,
    ua: p.updatedAt,
  };
  if (p.nameEn) c.ne = p.nameEn;
  if (p.aliases.length > 0) c.al = p.aliases;
  if (p.district) c.di = p.district;
  if (p.address) c.ad = p.address;
  if (p.microLocation) c.ml = p.microLocation;
  if (p.pianoType !== 'upright') c.pt = p.pianoType;
  if (p.brand) c.br = p.brand;
  if (p.model) c.mo = p.model;
  if (p.finish) c.fi = p.finish;
  if (p.status !== 'active') c.st = p.status;
  if (p.conditionRating !== null) c.cr = p.conditionRating;
  if (p.conditionNotes) c.cn = p.conditionNotes;
  if (p.issueTags.length > 0) c.it = p.issueTags;
  if (!p.isIndoor) c.in = 0;
  if (p.accessType !== 'free') c.ac = p.accessType;
  if (
    p.rules.timeLimitMinutes !== null ||
    p.rules.duetAllowed !== null ||
    p.rules.otherInstrumentsAllowed !== null ||
    p.rules.singingAllowed !== null ||
    p.rules.filmingAllowed !== null ||
    p.rules.weatherDependent ||
    p.rules.notes
  ) {
    c.ru = p.rules;
  }
  if (p.hours.is24h || p.hours.summary || p.hours.note || p.hours.days) {
    c.hr = p.hours;
  }
  if (p.photoUrl) c.ph = p.photoUrl;
  if (p.sourceUrl) c.su = p.sourceUrl;
  if (p.lastVerifiedAt) c.lv = p.lastVerifiedAt;
  return c;
}

export function fromCompactBasePiano(c: CompactBasePiano): Piano {
  return {
    id: c.i,
    slug: c.s,
    name: c.n,
    nameEn: c.ne ?? null,
    aliases: c.al ?? [],
    lat: c.la,
    lng: c.ln,
    countryCode: c.cc,
    country: c.co,
    city: c.ci,
    district: c.di ?? null,
    address: c.ad ?? '',
    microLocation: c.ml ?? '',
    timezone: c.tz,
    pianoType: c.pt ?? 'upright',
    brand: c.br ?? null,
    model: c.mo ?? null,
    finish: c.fi ?? null,
    status: c.st ?? 'active',
    conditionRating: c.cr ?? null,
    conditionNotes: c.cn ?? null,
    issueTags: c.it ?? [],
    isIndoor: c.in !== 0,
    accessType: c.ac ?? 'free',
    rules: {
      timeLimitMinutes: c.ru?.timeLimitMinutes ?? null,
      duetAllowed: c.ru?.duetAllowed ?? null,
      otherInstrumentsAllowed: c.ru?.otherInstrumentsAllowed ?? null,
      singingAllowed: c.ru?.singingAllowed ?? null,
      filmingAllowed: c.ru?.filmingAllowed ?? null,
      weatherDependent: c.ru?.weatherDependent ?? false,
      notes: c.ru?.notes ?? null,
    },
    hours: c.hr ?? {},
    photoUrl: c.ph ?? null,
    sourceUrl: c.su ?? null,
    verifiedCount: c.vc,
    lastVerifiedAt: c.lv ?? null,
    createdAt: c.ca,
    updatedAt: c.ua,
    version: 1,
  };
}

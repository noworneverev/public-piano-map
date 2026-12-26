export type PianoType = 'grand' | 'upright' | 'digital' | 'other';

export type PianoStatus =
  | 'active'
  | 'limited'
  | 'temporarily_closed'
  | 'removed'
  | 'unverified';

export type AccessType =
  | 'free'
  | 'ticket_gate'
  | 'purchase_required'
  | 'reservation'
  | 'admission_fee';

export type IssueTag =
  | 'out_of_tune'
  | 'sticky_keys'
  | 'dead_keys'
  | 'broken_pedal'
  | 'volume_muted'
  | 'weather_wear';

export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export interface TimeRange {
  open: string; // "HH:MM" 24-hour
  close: string; // "HH:MM" 24-hour ("24:00" allowed for midnight)
}

export interface PianoHours {
  is24h?: boolean;
  days?: Partial<Record<DayKey, TimeRange[]>>;
  summary?: string;
  note?: string;
}

export interface PianoRules {
  timeLimitMinutes: number | null;
  duetAllowed: boolean | null;
  otherInstrumentsAllowed: boolean | null;
  singingAllowed: boolean | null;
  filmingAllowed: boolean | null;
  weatherDependent: boolean;
  notes: string | null;
}

export interface Piano {
  id: string;
  slug: string;
  name: string;
  nameEn: string | null;
  aliases: string[];
  lat: number;
  lng: number;
  countryCode: string;
  country: string;
  city: string;
  district: string | null;
  address: string;
  microLocation: string;
  timezone: string;
  pianoType: PianoType;
  brand: string | null;
  model: string | null;
  finish: string | null;
  status: PianoStatus;
  conditionRating: number | null;
  conditionNotes: string | null;
  issueTags: IssueTag[];
  isIndoor: boolean;
  accessType: AccessType;
  rules: PianoRules;
  hours: PianoHours;
  photoUrl: string | null;
  sourceUrl: string | null;
  verifiedCount: number;
  lastVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export type RevisionAction = 'create' | 'edit' | 'verify' | 'status_change' | 'revert';

export interface PianoRevision {
  id: string;
  pianoId: string;
  version: number;
  action: RevisionAction;
  editorName: string;
  editorHash: string;
  summary: string | null;
  changedFields: string[];
  beforeData: Record<string, unknown> | null;
  afterData: Record<string, unknown> | null;
  createdAt: string;
}

export interface PianoEditableFields {
  name: string;
  nameEn: string | null;
  aliases: string[];
  lat: number;
  lng: number;
  countryCode: string;
  country: string;
  city: string;
  district: string | null;
  address: string;
  microLocation: string;
  timezone: string;
  pianoType: PianoType;
  brand: string | null;
  model: string | null;
  finish: string | null;
  status: PianoStatus;
  conditionRating: number | null;
  conditionNotes: string | null;
  issueTags: IssueTag[];
  isIndoor: boolean;
  accessType: AccessType;
  rules: PianoRules;
  hours: PianoHours;
  photoUrl: string | null;
  sourceUrl: string | null;
}

export type FreshnessLevel = 'fresh' | 'recent' | 'aging' | 'stale' | 'unknown';

export interface OpenState {
  isOpen: boolean | null; // null = unknown schedule
  localTimeLabel: string;
  todayHoursLabel: string | null;
  closesAt: string | null;
  opensAt: string | null;
}

export interface SearchFilters {
  query: string;
  openNow: boolean;
  pianoTypes: PianoType[];
  indoorOnly: boolean;
  freeAccessOnly: boolean;
  verifiedRecentOnly: boolean; // <= 60 days
  goodConditionOnly: boolean; // rating >= 4
  allowsEnsemble: boolean; // duet or other instruments
  allowsFilming: boolean;
  includeRemoved: boolean;
  playedOnly: boolean;
  sortBy: 'relevance' | 'distance' | 'freshness' | 'condition' | 'verified';
  withinBounds: boolean;
}

export interface PianoPhoto {
  id: string;
  pianoId: string;
  url: string;
  caption: string | null;
  uploaderName: string;
  sizeBytes: number;
  createdAt: string;
}

export interface PianoCheckin {
  id: string;
  pianoId: string;
  userUid: string | null;
  displayName: string;
  userPhotoUrl: string | null;
  piecePlayed: string | null;
  note: string | null;
  playedAt: string;
  createdAt: string;
  synced?: boolean;
}

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string;
  photoUrl: string | null;
}

export type Locale = 'zh-TW' | 'en' | 'ja';
export type ThemeMode = 'light' | 'dark';
export type UiStyle = 'editorial' | 'cream-journal' | 'marshmallow' | 'grid-zine';

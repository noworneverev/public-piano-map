import { z } from 'zod';

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$|^24:00$/;

export const timeRangeSchema = z.object({
  open: z.string().regex(timeRegex, 'Use HH:MM format'),
  close: z.string().regex(timeRegex, 'Use HH:MM format'),
});

export const pianoHoursSchema = z.object({
  is24h: z.boolean().optional(),
  days: z
    .object({
      mon: z.array(timeRangeSchema).max(4).optional(),
      tue: z.array(timeRangeSchema).max(4).optional(),
      wed: z.array(timeRangeSchema).max(4).optional(),
      thu: z.array(timeRangeSchema).max(4).optional(),
      fri: z.array(timeRangeSchema).max(4).optional(),
      sat: z.array(timeRangeSchema).max(4).optional(),
      sun: z.array(timeRangeSchema).max(4).optional(),
    })
    .optional(),
  summary: z.string().trim().max(160).optional(),
  note: z.string().trim().max(240).optional(),
});

export const pianoRulesBaseSchema = z.object({
  timeLimitMinutes: z.number().int().min(1).max(180).nullable(),
  duetAllowed: z.boolean().nullable(),
  otherInstrumentsAllowed: z.boolean().nullable(),
  singingAllowed: z.boolean().nullable(),
  filmingAllowed: z.boolean().nullable(),
  weatherDependent: z.boolean(),
  notes: z.string().trim().max(500).nullable(),
});

export const pianoRulesSchema = z.object({
  timeLimitMinutes: z.number().int().min(1).max(180).nullable().default(null),
  duetAllowed: z.boolean().nullable().default(null),
  otherInstrumentsAllowed: z.boolean().nullable().default(null),
  singingAllowed: z.boolean().nullable().default(null),
  filmingAllowed: z.boolean().nullable().default(null),
  weatherDependent: z.boolean().default(false),
  notes: z.string().trim().max(500).nullable().default(null),
});

export const issueTagSchema = z.enum([
  'out_of_tune',
  'sticky_keys',
  'dead_keys',
  'broken_pedal',
  'volume_muted',
  'weather_wear',
]);

const photoUrlValue = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => val === '' || /^https?:\/\/.+/i.test(val) || /^\/api\/photos\/[a-z0-9-]+$/i.test(val),
    'Must be a valid http(s) URL or uploaded photo path'
  )
  .transform((val) => (val === '' ? null : val))
  .nullable();

const httpUrlValue = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => val === '' || /^https?:\/\/.+/i.test(val),
    'Must be a valid http(s) URL'
  )
  .transform((val) => (val === '' ? null : val))
  .nullable();

const DEFAULT_RULES = {
  timeLimitMinutes: null,
  duetAllowed: null,
  otherInstrumentsAllowed: null,
  singingAllowed: null,
  filmingAllowed: null,
  weatherDependent: false,
  notes: null,
};

// Pure field definitions WITHOUT `.default()` so `.partial()` never overwrites omitted fields on PATCH!
const pianoBaseFields = {
  name: z.string().trim().min(2, 'Name is required').max(140),
  nameEn: z.string().trim().max(140).nullable(),
  aliases: z.array(z.string().trim().min(1).max(80)).max(24),
  lat: z.number().min(-85).max(85),
  lng: z.number().min(-180).max(180),
  countryCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, 'ISO 2-letter country code'),
  country: z.string().trim().min(1).max(80),
  city: z.string().trim().min(1).max(80),
  district: z.string().trim().max(80).nullable(),
  address: z.string().trim().max(240),
  microLocation: z.string().trim().max(280),
  timezone: z.string().trim().min(2).max(64),
  pianoType: z.enum(['grand', 'upright', 'digital', 'other']),
  brand: z.string().trim().max(60).nullable(),
  model: z.string().trim().max(60).nullable(),
  finish: z.string().trim().max(80).nullable(),
  status: z.enum(['active', 'limited', 'temporarily_closed', 'removed', 'unverified']),
  conditionRating: z.number().int().min(1).max(5).nullable(),
  conditionNotes: z.string().trim().max(400).nullable(),
  issueTags: z.array(issueTagSchema).max(6),
  isIndoor: z.boolean(),
  accessType: z.enum(['free', 'ticket_gate', 'purchase_required', 'reservation', 'admission_fee']),
  rules: pianoRulesBaseSchema.partial(),
  hours: pianoHoursSchema,
  photoUrl: photoUrlValue,
  sourceUrl: httpUrlValue,
};

export const pianoCreateSchema = z.object({
  name: pianoBaseFields.name,
  nameEn: pianoBaseFields.nameEn.optional().default(null),
  aliases: pianoBaseFields.aliases.optional().default([]),
  lat: pianoBaseFields.lat,
  lng: pianoBaseFields.lng,
  countryCode: pianoBaseFields.countryCode.default('ZZ'),
  country: pianoBaseFields.country,
  city: pianoBaseFields.city,
  district: pianoBaseFields.district.optional().default(null),
  address: pianoBaseFields.address.optional().default(''),
  microLocation: pianoBaseFields.microLocation.optional().default(''),
  timezone: pianoBaseFields.timezone.default('UTC'),
  pianoType: pianoBaseFields.pianoType.default('upright'),
  brand: pianoBaseFields.brand.optional().default(null),
  model: pianoBaseFields.model.optional().default(null),
  finish: pianoBaseFields.finish.optional().default(null),
  status: pianoBaseFields.status.default('active'),
  conditionRating: pianoBaseFields.conditionRating.optional().default(null),
  conditionNotes: pianoBaseFields.conditionNotes.optional().default(null),
  issueTags: pianoBaseFields.issueTags.optional().default([]),
  isIndoor: pianoBaseFields.isIndoor.default(true),
  accessType: pianoBaseFields.accessType.default('free'),
  rules: pianoRulesSchema.optional().default(DEFAULT_RULES),
  hours: pianoBaseFields.hours.optional().default({}),
  photoUrl: pianoBaseFields.photoUrl.optional().default(null),
  sourceUrl: pianoBaseFields.sourceUrl.optional().default(null),
  editorName: z.string().trim().max(40).optional(),
  summary: z.string().trim().max(200).optional(),
  clientToken: z.string().trim().min(8).max(80).optional(),
});

// Truly partial PATCH schema — omitted keys remain `undefined` and NEVER reset existing piano fields
export const pianoPatchSchema = z
  .object(pianoBaseFields)
  .partial()
  .extend({
    editorName: z.string().trim().max(40).optional(),
    summary: z.string().trim().max(200).optional(),
    clientToken: z.string().trim().min(8).max(80).optional(),
    expectedVersion: z.number().int().positive().optional(),
  });

export const verifyPianoSchema = z.object({
  status: z
    .enum(['active', 'limited', 'temporarily_closed', 'removed'])
    .default('active'),
  conditionRating: z.number().int().min(1).max(5).nullable().optional(),
  conditionNotes: z.string().trim().max(300).nullable().optional(),
  issueTags: z.array(issueTagSchema).max(6).optional(),
  editorName: z.string().trim().max(40).optional(),
  summary: z.string().trim().max(200).optional(),
  clientToken: z.string().trim().min(8).max(80).optional(),
});

export const revertPianoSchema = z.object({
  revisionId: z.string().trim().min(4).max(80),
  editorName: z.string().trim().max(40).optional(),
  summary: z.string().trim().max(200).optional(),
  clientToken: z.string().trim().min(8).max(80).optional(),
});

export const createCheckinSchema = z.object({
  piecePlayed: z.string().trim().max(120).nullable().optional().default(null),
  note: z.string().trim().max(240).nullable().optional().default(null),
  playedAt: z.string().datetime().optional(),
  displayName: z.string().trim().max(40).optional(),
  clientToken: z.string().trim().min(8).max(80).optional(),
});

export const syncCheckinsSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().trim().max(64).optional(),
        pianoId: z.string().trim().min(2).max(80),
        piecePlayed: z.string().trim().max(120).nullable().optional().default(null),
        note: z.string().trim().max(240).nullable().optional().default(null),
        playedAt: z.string().datetime(),
      })
    )
    .max(200),
  clientToken: z.string().trim().min(8).max(80).optional(),
});

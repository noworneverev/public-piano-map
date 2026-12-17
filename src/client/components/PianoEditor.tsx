import { useEffect, useState } from 'react';
import type {
  AccessType,
  IssueTag,
  Piano,
  PianoEditableFields,
  PianoHours,
  PianoStatus,
  PianoType,
} from '../../shared/types';
import {
  createPianoApi,
  getSavedNickname,
  reverseGeocode,
  saveNickname,
  updatePianoApi,
} from '../lib/api';
import type { Translations } from '../lib/i18n';
import { ArrowLeftIcon } from './Icons';

interface PianoEditorProps {
  t: Translations;
  mode: 'create' | 'edit';
  initialPiano?: Piano;
  coords: { lat: number; lng: number };
  onCancel: () => void;
  onSaved: (piano: Piano) => void;
}

const ALL_ISSUES: IssueTag[] = [
  'out_of_tune',
  'sticky_keys',
  'dead_keys',
  'broken_pedal',
  'volume_muted',
  'weather_wear',
];

function extractDefaultHours(hours?: PianoHours): {
  is24h: boolean;
  open: string;
  close: string;
  summary: string;
} {
  if (!hours) return { is24h: false, open: '09:00', close: '21:00', summary: '09:00–21:00' };
  const firstDay = hours.days?.mon?.[0] ?? hours.days?.tue?.[0] ?? hours.days?.sat?.[0];
  return {
    is24h: Boolean(hours.is24h),
    open: firstDay?.open ?? '09:00',
    close: firstDay?.close ?? '21:00',
    summary: hours.summary ?? (firstDay ? `${firstDay.open}–${firstDay.close}` : ''),
  };
}

export function PianoEditor({
  t,
  mode,
  initialPiano,
  coords,
  onCancel,
  onSaved,
}: PianoEditorProps) {
  const defaultHours = extractDefaultHours(initialPiano?.hours);

  const [name, setName] = useState(initialPiano?.name ?? '');
  const [nameEn, setNameEn] = useState(initialPiano?.nameEn ?? '');
  const [aliasesText, setAliasesText] = useState((initialPiano?.aliases ?? []).join(', '));
  const [city, setCity] = useState(initialPiano?.city ?? '');
  const [country, setCountry] = useState(initialPiano?.country ?? '');
  const [countryCode, setCountryCode] = useState(initialPiano?.countryCode ?? 'ZZ');
  const [district, setDistrict] = useState(initialPiano?.district ?? '');
  const [address, setAddress] = useState(initialPiano?.address ?? '');
  const [microLocation, setMicroLocation] = useState(initialPiano?.microLocation ?? '');
  const [timezone, setTimezone] = useState(
    initialPiano?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC'
  );
  const [pianoType, setPianoType] = useState<PianoType>(initialPiano?.pianoType ?? 'upright');
  const [brand, setBrand] = useState(initialPiano?.brand ?? '');
  const [model, setModel] = useState(initialPiano?.model ?? '');
  const [finish, setFinish] = useState(initialPiano?.finish ?? '');
  const [status, setStatus] = useState<PianoStatus>(initialPiano?.status ?? 'active');
  const [conditionRating, setConditionRating] = useState<number | null>(
    initialPiano?.conditionRating ?? 4
  );
  const [conditionNotes, setConditionNotes] = useState(initialPiano?.conditionNotes ?? '');
  const [issueTags, setIssueTags] = useState<IssueTag[]>(initialPiano?.issueTags ?? []);
  const [isIndoor, setIsIndoor] = useState(initialPiano?.isIndoor ?? true);
  const [accessType, setAccessType] = useState<AccessType>(initialPiano?.accessType ?? 'free');
  const [is24h, setIs24h] = useState(defaultHours.is24h);
  const [openTime, setOpenTime] = useState(defaultHours.open);
  const [closeTime, setCloseTime] = useState(defaultHours.close);
  const [hoursSummary, setHoursSummary] = useState(defaultHours.summary);
  const [timeLimit, setTimeLimit] = useState<string>(
    initialPiano?.rules.timeLimitMinutes ? String(initialPiano.rules.timeLimitMinutes) : ''
  );
  const [duetAllowed, setDuetAllowed] = useState<boolean | null>(
    initialPiano?.rules.duetAllowed ?? true
  );
  const [otherInstrumentsAllowed, setOtherInstrumentsAllowed] = useState<boolean | null>(
    initialPiano?.rules.otherInstrumentsAllowed ?? null
  );
  const [singingAllowed, setSingingAllowed] = useState<boolean | null>(
    initialPiano?.rules.singingAllowed ?? null
  );
  const [filmingAllowed, setFilmingAllowed] = useState<boolean | null>(
    initialPiano?.rules.filmingAllowed ?? true
  );
  const [weatherDependent, setWeatherDependent] = useState(
    initialPiano?.rules.weatherDependent ?? false
  );
  const [ruleNotes, setRuleNotes] = useState(initialPiano?.rules.notes ?? '');
  const [sourceUrl, setSourceUrl] = useState(initialPiano?.sourceUrl ?? '');
  const [editorName, setEditorName] = useState(() => getSavedNickname());
  const [summary, setSummary] = useState('');

  const [geocoding, setGeocoding] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Auto reverse-geocode when moving crosshair in Create mode
  useEffect(() => {
    if (mode !== 'create') return;
    let active = true;
    setGeocoding(true);
    const timer = window.setTimeout(() => {
      reverseGeocode(coords.lat, coords.lng)
        .then((res) => {
          if (!active || !res.ok) return;
          if (res.city) setCity(res.city);
          if (res.country) setCountry(res.country);
          if (res.countryCode) setCountryCode(res.countryCode);
          if (res.district !== undefined) setDistrict(res.district ?? '');
          if (res.address) setAddress(res.address);
          if (res.timezone) setTimezone(res.timezone);
          if (res.suggestedName && !name) setName(res.suggestedName);
        })
        .finally(() => {
          if (active) setGeocoding(false);
        });
    }, 450);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, coords.lat.toFixed(4), coords.lng.toFixed(4)]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError('Please enter the piano location name.');
      return;
    }
    if (!city.trim() || !country.trim()) {
      setError('City and country are required.');
      return;
    }

    const parsedAliases = aliasesText
      .split(/[,，、\n]/)
      .map((s) => s.trim())
      .filter(Boolean);

    const hoursObj: PianoHours = is24h
      ? { is24h: true, summary: hoursSummary.trim() || '24h' }
      : {
          days: {
            mon: [{ open: openTime, close: closeTime }],
            tue: [{ open: openTime, close: closeTime }],
            wed: [{ open: openTime, close: closeTime }],
            thu: [{ open: openTime, close: closeTime }],
            fri: [{ open: openTime, close: closeTime }],
            sat: [{ open: openTime, close: closeTime }],
            sun: [{ open: openTime, close: closeTime }],
          },
          summary: hoursSummary.trim() || `${openTime}–${closeTime}`,
          ...(initialPiano?.hours.note ? { note: initialPiano.hours.note } : {}),
        };

    const payload: PianoEditableFields = {
      name: name.trim(),
      nameEn: nameEn.trim() || null,
      aliases: parsedAliases,
      lat: Number(coords.lat.toFixed(6)),
      lng: Number(coords.lng.toFixed(6)),
      countryCode: (countryCode.trim() || 'ZZ').toUpperCase().slice(0, 2),
      country: country.trim(),
      city: city.trim(),
      district: district.trim() || null,
      address: address.trim(),
      microLocation: microLocation.trim(),
      timezone: timezone.trim() || 'UTC',
      pianoType,
      brand: brand.trim() || null,
      model: model.trim() || null,
      finish: finish.trim() || null,
      status,
      conditionRating: status === 'removed' ? null : conditionRating,
      conditionNotes: conditionNotes.trim() || null,
      issueTags,
      isIndoor,
      accessType,
      rules: {
        timeLimitMinutes: timeLimit.trim() ? Number(timeLimit) : null,
        duetAllowed,
        otherInstrumentsAllowed,
        singingAllowed,
        filmingAllowed,
        weatherDependent,
        notes: ruleNotes.trim() || null,
      },
      hours: hoursObj,
      photoUrl: initialPiano?.photoUrl ?? null,
      sourceUrl: sourceUrl.trim() || null,
    };

    setSubmitting(true);
    try {
      saveNickname(editorName);
      const saved =
        mode === 'create'
          ? await createPianoApi({
              ...payload,
              editorName: editorName.trim() || undefined,
              summary: summary.trim() || undefined,
            })
          : await updatePianoApi(initialPiano!.id, {
              ...payload,
              editorName: editorName.trim() || undefined,
              summary: summary.trim() || undefined,
              expectedVersion: initialPiano!.version,
            });
      onSaved(saved);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex h-full flex-col">
      {/* Editor Header */}
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
          >
            <ArrowLeftIcon size={15} />
          </button>
          <div>
            <div className="text-[13.5px] font-semibold text-[var(--ink-primary)]">
              {mode === 'create' ? t.addPiano : t.editModeTitle}
            </div>
            <div className="text-[11px] text-[var(--status-active)]">{t.noLoginBadge}</div>
          </div>
        </div>
        <span className="font-mono-tabular rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--ink-secondary)]">
          {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
        </span>
      </div>

      {/* Scrollable Structured Fields */}
      <div className="atlas-scroll flex-1 space-y-5 overflow-y-auto px-4 py-4 text-[12.5px]">
        <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-[11.5px] leading-relaxed text-[var(--ink-secondary)]">
          {mode === 'create'
            ? geocoding
              ? t.locatingAddress
              : t.addModeBannerHint
            : t.dragPinHint}
        </div>

        {/* Section 1: Location */}
        <div className="space-y-2.5">
          <Field label={t.fieldName}>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="editor-input"
            />
          </Field>

          <Field label={t.fieldNameEn}>
            <input
              type="text"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              className="editor-input"
            />
          </Field>

          <div className="grid grid-cols-5 gap-2">
            <div className="col-span-2">
              <Field label={t.fieldCity}>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="editor-input"
                />
              </Field>
            </div>
            <div className="col-span-2">
              <Field label={t.fieldCountry}>
                <input
                  type="text"
                  required
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="editor-input"
                />
              </Field>
            </div>
            <div className="col-span-1">
              <Field label={t.fieldCountryCode}>
                <input
                  type="text"
                  maxLength={2}
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value.toUpperCase())}
                  className="editor-input font-mono-tabular uppercase"
                />
              </Field>
            </div>
          </div>

          <Field label={t.fieldMicroLocation} hint={t.fieldMicroLocationHint}>
            <textarea
              rows={2}
              value={microLocation}
              onChange={(e) => setMicroLocation(e.target.value)}
              className="editor-input"
            />
          </Field>

          <div className="grid grid-cols-2 gap-2">
            <Field label={t.fieldDistrict}>
              <input
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="editor-input"
              />
            </Field>
            <Field label={t.fieldTimezone}>
              <input
                type="text"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="editor-input font-mono-tabular"
              />
            </Field>
          </div>

          <Field label={t.fieldAddress}>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="editor-input"
            />
          </Field>

          <Field label={t.fieldAliases} hint={t.fieldAliasesHint}>
            <input
              type="text"
              value={aliasesText}
              onChange={(e) => setAliasesText(e.target.value)}
              className="editor-input"
            />
          </Field>
        </div>

        {/* Section 2: Instrument & Status */}
        <div className="space-y-2.5 border-t border-[var(--border-hairline)] pt-4">
          <Field label={t.fieldPianoType}>
            <div className="grid grid-cols-4 gap-1.5">
              {(['grand', 'upright', 'digital', 'other'] as PianoType[]).map((pt) => (
                <button
                  key={pt}
                  type="button"
                  onClick={() => setPianoType(pt)}
                  className={`rounded-md border px-2 py-1.5 text-[11.5px] font-medium transition ${
                    pianoType === pt
                      ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {t.typeLabel[pt]}
                </button>
              ))}
            </div>
          </Field>

          <div className="grid grid-cols-2 gap-2">
            <Field label={t.fieldBrand}>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="editor-input"
              />
            </Field>
            <Field label={t.fieldModel}>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="editor-input"
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Field label={t.fieldFinish}>
              <input
                type="text"
                value={finish}
                onChange={(e) => setFinish(e.target.value)}
                className="editor-input"
              />
            </Field>
            <Field label={t.fieldStatus}>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PianoStatus)}
                className="editor-input"
              >
                {(['active', 'limited', 'temporarily_closed', 'removed', 'unverified'] as PianoStatus[]).map(
                  (st) => (
                    <option key={st} value={st}>
                      {t.statusLabel[st]}
                    </option>
                  )
                )}
              </select>
            </Field>
          </div>

          <Field label={t.fieldConditionRating}>
            <div className="grid grid-cols-5 gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setConditionRating(n)}
                  className={`font-mono-tabular h-7 rounded border text-[12px] font-medium ${
                    conditionRating === n
                      ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </Field>

          <Field label={t.knownIssues}>
            <div className="flex flex-wrap gap-1.5">
              {ALL_ISSUES.map((tag) => {
                const active = issueTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() =>
                      setIssueTags(
                        active ? issueTags.filter((x) => x !== tag) : [...issueTags, tag]
                      )
                    }
                    className={`rounded-full border px-2 py-0.5 text-[11px] ${
                      active
                        ? 'border-[var(--status-limited)] bg-[var(--status-limited-soft)] font-medium text-[var(--status-limited)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {t.issueLabel[tag]}
                  </button>
                );
              })}
            </div>
          </Field>

          <Field label={t.fieldConditionNotes}>
            <textarea
              rows={2}
              value={conditionNotes}
              onChange={(e) => setConditionNotes(e.target.value)}
              className="editor-input"
            />
          </Field>
        </div>

        {/* Section 3: Opening Hours & Structured Rules */}
        <div className="space-y-2.5 border-t border-[var(--border-hairline)] pt-4">
          <label className="flex items-center gap-2 text-[12.5px] font-medium text-[var(--ink-primary)]">
            <input
              type="checkbox"
              checked={is24h}
              onChange={(e) => setIs24h(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>{t.fieldIs24h}</span>
          </label>

          {!is24h && (
            <div className="grid grid-cols-2 gap-2">
              <Field label={t.fieldOpenTime}>
                <input
                  type="time"
                  value={openTime}
                  onChange={(e) => setOpenTime(e.target.value)}
                  className="editor-input font-mono-tabular"
                />
              </Field>
              <Field label={t.fieldCloseTime}>
                <input
                  type="time"
                  value={closeTime}
                  onChange={(e) => setCloseTime(e.target.value)}
                  className="editor-input font-mono-tabular"
                />
              </Field>
            </div>
          )}

          <Field label={t.fieldHoursSummary}>
            <input
              type="text"
              value={hoursSummary}
              onChange={(e) => setHoursSummary(e.target.value)}
              className="editor-input"
            />
          </Field>

          <div className="grid grid-cols-2 gap-2">
            <Field label={t.fieldAccessType}>
              <select
                value={accessType}
                onChange={(e) => setAccessType(e.target.value as AccessType)}
                className="editor-input"
              >
                {(['free', 'ticket_gate', 'purchase_required', 'reservation', 'admission_fee'] as AccessType[]).map(
                  (a) => (
                    <option key={a} value={a}>
                      {t.accessLabel[a]}
                    </option>
                  )
                )}
              </select>
            </Field>
            <Field label={t.fieldTimeLimit}>
              <input
                type="number"
                min={1}
                max={180}
                value={timeLimit}
                onChange={(e) => setTimeLimit(e.target.value)}
                className="editor-input font-mono-tabular"
              />
            </Field>
          </div>

          <div className="flex flex-wrap gap-4 py-1">
            <label className="flex items-center gap-1.5 text-[12px]">
              <input
                type="checkbox"
                checked={isIndoor}
                onChange={(e) => setIsIndoor(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span>{t.fieldIsIndoor}</span>
            </label>
            <label className="flex items-center gap-1.5 text-[12px]">
              <input
                type="checkbox"
                checked={weatherDependent}
                onChange={(e) => setWeatherDependent(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span>{t.weatherSensitive}</span>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <TriStateRule t={t} label={t.duetLabel} value={duetAllowed} onChange={setDuetAllowed} />
            <TriStateRule
              t={t}
              label={t.ensembleLabel}
              value={otherInstrumentsAllowed}
              onChange={setOtherInstrumentsAllowed}
            />
            <TriStateRule
              t={t}
              label={t.singingLabel}
              value={singingAllowed}
              onChange={setSingingAllowed}
            />
            <TriStateRule
              t={t}
              label={t.filmingLabel}
              value={filmingAllowed}
              onChange={setFilmingAllowed}
            />
          </div>

          <Field label={t.fieldRuleNotes}>
            <textarea
              rows={2}
              value={ruleNotes}
              onChange={(e) => setRuleNotes(e.target.value)}
              className="editor-input"
            />
          </Field>

          <Field label={t.fieldSourceUrl}>
            <input
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://..."
              className="editor-input"
            />
          </Field>
        </div>

        {/* Section 4: Optional Attribution & Summary */}
        <div className="space-y-2.5 border-t border-[var(--border-hairline)] pt-4">
          <Field label={t.fieldEditSummary}>
            <input
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder={t.fieldEditSummaryPlaceholder}
              className="editor-input"
            />
          </Field>
          <Field label={t.fieldEditorName}>
            <input
              type="text"
              value={editorName}
              onChange={(e) => setEditorName(e.target.value)}
              className="editor-input"
            />
          </Field>
        </div>

        {error && (
          <div className="rounded-md border border-[var(--status-removed)] bg-[var(--status-removed-soft)] px-3 py-2 text-[12px] text-[var(--status-removed)]">
            {error}
          </div>
        )}
      </div>

      {/* Sticky Footer Actions */}
      <div className="sticky bottom-0 flex items-center justify-end gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3">
        <button
          type="button"
          onClick={onCancel}
          className="h-9 rounded-md border border-[var(--border-hairline)] px-3.5 text-[12.5px] font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
        >
          {t.cancel}
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="h-9 rounded-md bg-[var(--accent)] px-4 text-[12.5px] font-medium text-white transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
        >
          {submitting ? t.saving : mode === 'create' ? t.createPiano : t.saveChanges}
        </button>
      </div>
    </form>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <div className="mb-1 text-[11.5px] font-medium text-[var(--ink-secondary)]">{label}</div>
      {children}
      {hint && <div className="mt-1 text-[10.5px] text-[var(--ink-tertiary)]">{hint}</div>}
    </label>
  );
}

function TriStateRule({
  t,
  label,
  value,
  onChange,
}: {
  t: Translations;
  label: string;
  value: boolean | null;
  onChange: (next: boolean | null) => void;
}) {
  return (
    <div>
      <div className="mb-1 text-[11px] font-medium text-[var(--ink-secondary)]">{label}</div>
      <div className="grid grid-cols-3 overflow-hidden rounded-md border border-[var(--border-hairline)] text-[11px]">
        {(
          [
            { v: true, label: t.allowed },
            { v: false, label: t.notAllowed },
            { v: null, label: t.unknown },
          ] as const
        ).map((opt) => (
          <button
            key={String(opt.v)}
            type="button"
            onClick={() => onChange(opt.v)}
            className={`py-1 font-medium transition ${
              value === opt.v
                ? 'bg-[var(--ink-primary)] text-[var(--bg-surface)]'
                : 'bg-[var(--bg-surface)] text-[var(--ink-tertiary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

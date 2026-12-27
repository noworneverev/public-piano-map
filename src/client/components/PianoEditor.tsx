import { useEffect, useMemo, useRef, useState } from 'react';
import { formatDistance, haversineKm } from '../../shared/hours';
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
  resolveMediaUrl,
  reverseGeocode,
  updatePianoApi,
  uploadPianoPhotoApi,
} from '../lib/api';
import type { Translations } from '../lib/i18n';
import { ArrowLeftIcon, CameraIcon, ChevronIcon } from './Icons';

interface PianoEditorProps {
  t: Translations;
  mode: 'create' | 'edit';
  initialPiano?: Piano;
  coords: { lat: number; lng: number };
  existingPianos?: Piano[];
  onSelectExisting?: (piano: Piano) => void;
  onCancel: () => void;
  onSaved: (piano: Piano) => void;
  onAdjustPinOnMap?: () => void;
  onToast?: (message: string) => void;
}

const ALL_ISSUES: IssueTag[] = [
  'out_of_tune',
  'sticky_keys',
  'dead_keys',
  'broken_pedal',
  'volume_muted',
  'weather_wear',
];

function parseSimpleHoursInput(raw: string, is24h: boolean, existingNote?: string): PianoHours {
  if (is24h) {
    return { is24h: true, summary: raw.trim() || '00:00–24:00' };
  }
  const text = raw.trim();
  if (!text) return {};
  // Automatically parse "09:00-21:00" or "9:00–21:30" into structured daily ranges
  const match = text.match(/(\d{1,2}):(\d{2})\s*[-–~〜]\s*(\d{1,2}):(\d{2})/);
  if (match) {
    const open = `${match[1].padStart(2, '0')}:${match[2]}`;
    const close = `${match[3].padStart(2, '0')}:${match[4]}`;
    const r = [{ open, close }];
    return {
      days: { mon: r, tue: r, wed: r, thu: r, fri: r, sat: r, sun: r },
      summary: text,
      ...(existingNote ? { note: existingNote } : {}),
    };
  }
  return {
    summary: text,
    ...(existingNote ? { note: existingNote } : {}),
  };
}

export function PianoEditor({
  t,
  mode,
  initialPiano,
  coords,
  existingPianos,
  onSelectExisting,
  onCancel,
  onSaved,
  onAdjustPinOnMap,
  onToast,
}: PianoEditorProps) {
  // Core 5 effortless fields visible by default
  const [name, setName] = useState(initialPiano?.name ?? '');
  const [microLocation, setMicroLocation] = useState(initialPiano?.microLocation ?? '');
  const [pianoType, setPianoType] = useState<PianoType>(initialPiano?.pianoType ?? 'upright');
  const [status, setStatus] = useState<PianoStatus>(initialPiano?.status ?? 'active');
  const [is24h, setIs24h] = useState(Boolean(initialPiano?.hours.is24h));
  const [hoursText, setHoursText] = useState(initialPiano?.hours.summary ?? '');
  const [hoursTouched, setHoursTouched] = useState(false);
  const [conditionRating, setConditionRating] = useState<number | null>(
    initialPiano?.conditionRating ?? null
  );
  // Keep conditionNotes strictly decoupled from rules.notes so editing never duplicates rules.notes!
  const [notes, setNotes] = useState(initialPiano?.conditionNotes ?? '');
  const [rulesNotes, setRulesNotes] = useState(initialPiano?.rules.notes ?? '');

  // Direct photo upload right inside editor
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingPhoto, setPendingPhoto] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(
    resolveMediaUrl(initialPiano?.photoUrl)
  );

  // Progressive disclosure — secondary details (collapsed by default!)
  const [showMoreInstrument, setShowMoreInstrument] = useState(false);
  const [showMoreLocation, setShowMoreLocation] = useState(false);

  const [brand, setBrand] = useState(initialPiano?.brand ?? '');
  const [model, setModel] = useState(initialPiano?.model ?? '');
  const [issueTags, setIssueTags] = useState<IssueTag[]>(initialPiano?.issueTags ?? []);
  const [isIndoor, setIsIndoor] = useState(initialPiano?.isIndoor ?? true);
  const [accessType, setAccessType] = useState<AccessType>(initialPiano?.accessType ?? 'free');
  const [timeLimit, setTimeLimit] = useState<string>(
    initialPiano?.rules.timeLimitMinutes ? String(initialPiano.rules.timeLimitMinutes) : ''
  );
  const [duetAllowed, setDuetAllowed] = useState<boolean | null>(
    initialPiano?.rules.duetAllowed ?? null
  );
  const [otherInstrumentsAllowed, setOtherInstrumentsAllowed] = useState<boolean | null>(
    initialPiano?.rules.otherInstrumentsAllowed ?? null
  );
  const [singingAllowed, setSingingAllowed] = useState<boolean | null>(
    initialPiano?.rules.singingAllowed ?? null
  );
  const [filmingAllowed, setFilmingAllowed] = useState<boolean | null>(
    initialPiano?.rules.filmingAllowed ?? null
  );
  const [weatherDependent, setWeatherDependent] = useState(
    initialPiano?.rules.weatherDependent ?? false
  );
  const [sourceUrl, setSourceUrl] = useState(initialPiano?.sourceUrl ?? '');

  // Location details (auto-filled by reverse geocoding on create!)
  const [nameEn, setNameEn] = useState(initialPiano?.nameEn ?? '');
  const [city, setCity] = useState(initialPiano?.city ?? '');
  const [country, setCountry] = useState(initialPiano?.country ?? '');
  const [countryCode, setCountryCode] = useState(initialPiano?.countryCode ?? 'ZZ');
  const [district, setDistrict] = useState(initialPiano?.district ?? '');
  const [address, setAddress] = useState(initialPiano?.address ?? '');
  const [timezone, setTimezone] = useState(
    initialPiano?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC'
  );
  const [aliasesText, setAliasesText] = useState((initialPiano?.aliases ?? []).join(', '));
  const [editNote, setEditNote] = useState('');

  const [geocoding, setGeocoding] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Proximity duplicate detector in Create mode (flags active pianos within 150 m)
  const nearbyDuplicate = useMemo(() => {
    if (mode !== 'create' || !existingPianos || existingPianos.length === 0) return null;
    let closest: { piano: Piano; km: number } | null = null;
    for (const p of existingPianos) {
      if (p.status === 'removed') continue;
      if (Math.abs(p.lat - coords.lat) > 0.002 || Math.abs(p.lng - coords.lng) > 0.003) continue;
      const km = haversineKm(coords.lat, coords.lng, p.lat, p.lng);
      if (km <= 0.15 && (!closest || km < closest.km)) {
        closest = { piano: p, km };
      }
    }
    return closest;
  }, [mode, existingPianos, coords.lat, coords.lng]);

  const isDirty = useMemo(() => {
    if (mode === 'create') {
      return Boolean(name.trim() || microLocation.trim() || notes.trim() || pendingPhoto);
    }
    if (!initialPiano) return false;
    return (
      name !== initialPiano.name ||
      microLocation !== initialPiano.microLocation ||
      pianoType !== initialPiano.pianoType ||
      status !== initialPiano.status ||
      hoursTouched ||
      conditionRating !== initialPiano.conditionRating ||
      notes !== (initialPiano.conditionNotes ?? '') ||
      rulesNotes !== (initialPiano.rules.notes ?? '') ||
      Boolean(pendingPhoto)
    );
  }, [
    mode,
    initialPiano,
    name,
    microLocation,
    pianoType,
    status,
    hoursTouched,
    conditionRating,
    notes,
    rulesNotes,
    pendingPhoto,
  ]);

  const handleRequestCancel = () => {
    if (isDirty && !window.confirm(t.discardChangesConfirm)) {
      return;
    }
    onCancel();
  };

  useEffect(() => {
    return () => {
      if (photoPreviewUrl && photoPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
    };
  }, [photoPreviewUrl]);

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

  const handlePhotoPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPendingPhoto(file);
    const url = URL.createObjectURL(file);
    setPhotoPreviewUrl(url);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError(t.errorNameRequired);
      return;
    }

    const resolvedCity = city.trim() || 'Unknown';
    const resolvedCountry = country.trim() || 'Unknown';

    const parsedAliases = aliasesText
      .split(/[,，、\n]/)
      .map((s) => s.trim())
      .filter(Boolean);

    // Preserve complex per-day hours (e.g., Tuesday closures / weekend schedules) unless user actually edited hours!
    const hoursObj =
      mode === 'edit' && !hoursTouched && initialPiano
        ? initialPiano.hours
        : parseSimpleHoursInput(hoursText, is24h, initialPiano?.hours.note);

    const payload: PianoEditableFields = {
      name: name.trim(),
      nameEn: nameEn.trim() || null,
      aliases: parsedAliases,
      lat: Number(coords.lat.toFixed(6)),
      lng: Number(coords.lng.toFixed(6)),
      countryCode: (countryCode.trim() || 'ZZ').toUpperCase().slice(0, 2),
      country: resolvedCountry,
      city: resolvedCity,
      district: district.trim() || null,
      address: address.trim(),
      microLocation: microLocation.trim(),
      timezone: timezone.trim() || 'UTC',
      pianoType,
      brand: brand.trim() || null,
      model: model.trim() || null,
      finish: initialPiano?.finish ?? null,
      status,
      conditionRating: status === 'removed' ? null : conditionRating,
      conditionNotes: notes.trim() || null,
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
        notes: rulesNotes.trim() || null,
      },
      hours: hoursObj,
      photoUrl: initialPiano?.photoUrl ?? null,
      sourceUrl: sourceUrl.trim() || null,
    };

    setSubmitting(true);
    try {
      const editorName = getSavedNickname() || undefined;
      let saved =
        mode === 'create'
          ? await createPianoApi({
              ...payload,
              editorName,
              summary: editNote.trim() || undefined,
            })
          : await updatePianoApi(initialPiano!.id, {
              ...payload,
              editorName,
              summary: editNote.trim() || undefined,
              expectedVersion: initialPiano!.version,
            });

      // Never leave form stuck in Create mode if piano succeeded but optional photo failed (prevents duplicate pianos!)
      if (pendingPhoto) {
        try {
          const uploaded = await uploadPianoPhotoApi(saved.id, pendingPhoto);
          saved = uploaded.piano;
        } catch {
          onToast?.(t.photoUploadRetryHint);
        }
      }

      onSaved(saved);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex h-full flex-col">
      {/* Clean Minimal Header (omits duplicate mode title on mobile where the bottom sheet bar already displays it) */}
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-3 py-2 backdrop-blur-sm md:px-4 md:py-2.5">
        <div className="flex items-center gap-1.5 md:gap-2">
          <button
            type="button"
            onClick={handleRequestCancel}
            aria-label={t.cancel}
            className="flex h-7 items-center gap-1 rounded-md px-1.5 text-[12.5px] font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] md:w-7 md:justify-center md:px-0"
          >
            <ArrowLeftIcon size={15} />
            <span className="md:hidden">{t.backToList}</span>
          </button>
          <span className="hidden text-[14px] font-semibold text-[var(--ink-primary)] md:inline">
            {mode === 'create' ? t.addPiano : t.editModeTitle}
          </span>
        </div>

        <span className="font-mono-tabular truncate pl-2 text-[11px] text-[var(--ink-tertiary)]">
          {geocoding ? t.locatingAddress : city ? `${city}${country ? `, ${country}` : ''}` : `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`}
        </span>
      </div>

      {/* Focused Essential Fields (Only 5 simple blocks!) */}
      <div className="atlas-scroll flex-1 space-y-4 overflow-y-auto px-4 py-4 text-[12.5px]">
        {nearbyDuplicate && (
          <div className="rounded-md border border-[var(--status-limited)]/45 bg-[var(--status-limited-soft)] px-3 py-2.5 text-[12px]">
            <div className="font-medium text-[var(--status-limited)]">
              {t.nearbyDuplicateWarning(
                formatDistance(nearbyDuplicate.km),
                nearbyDuplicate.piano.name
              )}
            </div>
            {onSelectExisting && (
              <button
                type="button"
                onClick={() => onSelectExisting(nearbyDuplicate.piano)}
                className="mt-1.5 text-[11.5px] font-semibold text-[var(--ink-primary)] underline underline-offset-2 hover:text-[var(--accent)]"
              >
                {t.openExistingPiano} →
              </button>
            )}
          </div>
        )}

        {mode === 'edit' && (
          <div className="flex items-center justify-between gap-2 rounded-md bg-[var(--bg-subtle)] px-3 py-2 text-[11.5px] text-[var(--ink-secondary)]">
            <span>{t.dragPinHint}</span>
            {onAdjustPinOnMap && (
              <button
                type="button"
                onClick={onAdjustPinOnMap}
                className="shrink-0 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-medium text-[var(--accent)] md:hidden"
              >
                {t.adjustOnMap}
              </button>
            )}
          </div>
        )}

        {/* 1. Direct Photo Picker */}
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoPick}
            className="hidden"
          />
          {photoPreviewUrl ? (
            <div className="group relative overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
              <img
                src={photoPreviewUrl}
                alt={name || 'Piano preview'}
                className="h-36 w-full object-cover"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute right-2 bottom-2 flex items-center gap-1.5 rounded-md bg-[#171614]/82 px-2.5 py-1 text-[11.5px] font-medium text-white backdrop-blur-sm transition hover:bg-[#171614]"
              >
                <CameraIcon size={13} />
                <span>{t.addPhoto}</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)]/55 px-4 py-4 text-[12.5px] text-[var(--ink-secondary)] transition hover:border-[var(--accent)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
            >
              <CameraIcon size={16} className="text-[var(--accent)]" />
              <span className="font-medium">{t.addPhoto}</span>
              <span className="text-[11px] text-[var(--ink-tertiary)]">· {t.fieldPhotoHint}</span>
            </button>
          )}
        </div>

        {/* 2. Name & Exact Spot */}
        <div className="space-y-3">
          <Field label={t.fieldName}>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.fieldNamePlaceholder}
              className="editor-input"
            />
          </Field>

          <Field label={t.fieldMicroLocation}>
            <textarea
              rows={2}
              value={microLocation}
              onChange={(e) => setMicroLocation(e.target.value)}
              placeholder={t.fieldMicroLocationPlaceholder}
              className="editor-input"
            />
          </Field>
        </div>

        {/* 3. Piano Type & Status */}
        <div className="space-y-3">
          <Field label={t.fieldPianoType}>
            <div className="grid grid-cols-3 gap-1.5">
              {(['upright', 'grand', 'digital'] as PianoType[]).map((pt) => (
                <button
                  key={pt}
                  type="button"
                  onClick={() => setPianoType(pt)}
                  className={`rounded-md border py-1.5 text-[12px] font-medium transition ${
                    pianoType === pt
                      ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  {t.typeLabel[pt]}
                </button>
              ))}
            </div>
          </Field>

          <Field label={t.fieldStatus}>
            <div className="grid grid-cols-4 gap-1.5">
              {(['active', 'limited', 'temporarily_closed', 'removed'] as PianoStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatus(st)}
                  className={`rounded-md border py-1.5 text-[11.5px] font-medium transition ${
                    status === st
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  {t.statusLabel[st]}
                </button>
              ))}
            </div>
          </Field>
        </div>

        {/* 4. Opening Hours (Single clean field + 24h switch) */}
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Field label={t.fieldHours}>
              <input
                type="text"
                disabled={is24h}
                value={is24h ? '00:00–24:00' : hoursText}
                onChange={(e) => {
                  setHoursTouched(true);
                  setHoursText(e.target.value);
                }}
                placeholder={t.fieldHoursPlaceholder}
                className="editor-input font-mono-tabular disabled:opacity-60"
              />
            </Field>
          </div>
          <label className="flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-[12px] text-[var(--ink-primary)] md:h-[34px] md:min-h-0">
            <input
              type="checkbox"
              checked={is24h}
              onChange={(e) => {
                setHoursTouched(true);
                setIs24h(e.target.checked);
              }}
              className="h-3.5 w-3.5 accent-[var(--accent)]"
            />
            <span>{t.fieldIs24h}</span>
          </label>
        </div>

        {/* 5. Condition Rating & Notes */}
        <div className="space-y-3">
          {status !== 'removed' && (
            <Field label={t.fieldConditionRating}>
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setConditionRating(conditionRating === n ? null : n)}
                    className={`font-mono-tabular h-8 rounded-md border text-[12px] font-medium transition ${
                      conditionRating === n
                        ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </Field>
          )}

          <Field label={t.fieldNotes}>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t.fieldNotesPlaceholder}
              className="editor-input"
            />
          </Field>
        </div>

        {/* Collapsible Group A: Brand, Access & Playing Rules */}
        <div className="border-t border-[var(--border-hairline)] pt-3">
          <button
            type="button"
            aria-expanded={showMoreInstrument}
            onClick={() => setShowMoreInstrument((v) => !v)}
            className="flex w-full items-center justify-between py-1 text-[12.5px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            <span>{t.sectionMoreInstrument}</span>
            <ChevronIcon
              size={14}
              className={`transition-transform ${showMoreInstrument ? 'rotate-180' : ''}`}
            />
          </button>

          {showMoreInstrument && (
            <div className="mt-3 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <Field label={t.fieldBrand}>
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="Yamaha / Kawai / Steinway"
                    className="editor-input"
                  />
                </Field>
                <Field label={t.fieldModel}>
                  <input
                    type="text"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="C3X / U1"
                    className="editor-input"
                  />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Field label={t.fieldAccessType}>
                  <select
                    value={accessType}
                    onChange={(e) => setAccessType(e.target.value as AccessType)}
                    className="editor-input"
                  >
                    {(
                      ['free', 'ticket_gate', 'purchase_required', 'reservation', 'admission_fee'] as AccessType[]
                    ).map((a) => (
                      <option key={a} value={a}>
                        {t.accessLabel[a]}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={t.fieldTimeLimit}>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={timeLimit}
                    onChange={(e) => setTimeLimit(e.target.value)}
                    placeholder="10"
                    className="editor-input font-mono-tabular"
                  />
                </Field>
              </div>

              <div className="flex flex-wrap gap-4 py-0.5">
                <label className="flex cursor-pointer items-center gap-1.5 text-[12px]">
                  <input
                    type="checkbox"
                    checked={isIndoor}
                    onChange={(e) => setIsIndoor(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[var(--accent)]"
                  />
                  <span>{t.fieldIsIndoor}</span>
                </label>
                <label className="flex cursor-pointer items-center gap-1.5 text-[12px]">
                  <input
                    type="checkbox"
                    checked={weatherDependent}
                    onChange={(e) => setWeatherDependent(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[var(--accent)]"
                  />
                  <span>{t.weatherSensitive}</span>
                </label>
              </div>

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

              <Field label={t.fieldRulesNotes}>
                <textarea
                  rows={2}
                  value={rulesNotes}
                  onChange={(e) => setRulesNotes(e.target.value)}
                  placeholder={t.fieldRulesNotesPlaceholder}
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
          )}
        </div>

        {/* Collapsible Group B: Address, English Name & Aliases */}
        <div className="border-t border-[var(--border-hairline)] pt-3">
          <button
            type="button"
            aria-expanded={showMoreLocation}
            onClick={() => setShowMoreLocation((v) => !v)}
            className="flex w-full items-center justify-between py-1 text-[12.5px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            <span>{t.sectionMoreLocation}</span>
            <ChevronIcon
              size={14}
              className={`transition-transform ${showMoreLocation ? 'rotate-180' : ''}`}
            />
          </button>

          {showMoreLocation && (
            <div className="mt-3 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <Field label={t.fieldCity}>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="editor-input"
                  />
                </Field>
                <Field label={t.fieldCountry}>
                  <input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="editor-input"
                  />
                </Field>
              </div>
              <Field label={t.fieldNameEn}>
                <input
                  type="text"
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  className="editor-input"
                />
              </Field>
              <Field label={t.fieldAddress}>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="editor-input"
                />
              </Field>
              <Field label={t.fieldAliases}>
                <input
                  type="text"
                  value={aliasesText}
                  onChange={(e) => setAliasesText(e.target.value)}
                  placeholder={t.fieldAliasesPlaceholder}
                  className="editor-input"
                />
              </Field>
            </div>
          )}
        </div>

        {/* Optional Edit Note with explicit accessible label */}
        <div className="border-t border-[var(--border-hairline)] pt-3">
          <Field label={t.fieldEditNote}>
            <input
              type="text"
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
              placeholder={t.fieldEditNotePlaceholder}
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

      {/* Sticky Footer */}
      <div className="sticky bottom-0 flex items-center justify-end gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3">
        <button
          type="button"
          onClick={handleRequestCancel}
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
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <div className="mb-1 text-[11.5px] font-medium text-[var(--ink-secondary)]">{label}</div>
      {children}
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

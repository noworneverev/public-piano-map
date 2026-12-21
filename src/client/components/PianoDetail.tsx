import { useEffect, useRef, useState } from 'react';
import { computeFreshness, computeOpenState, getDaysSince } from '../../shared/hours';
import type {
  AuthUser,
  IssueTag,
  Piano,
  PianoCheckin,
  PianoPhoto,
  PianoRevision,
  PianoStatus,
} from '../../shared/types';
import {
  fetchPianoCheckins,
  fetchPianoPhotos,
  fetchPianoRevisions,
  getSavedNickname,
  resolveMediaUrl,
  revertPianoApi,
  uploadPianoPhotoApi,
  verifyPianoApi,
} from '../lib/api';
import type { Translations } from '../lib/i18n';
import {
  ArrowLeftIcon,
  CameraIcon,
  CheckCircleIcon,
  ClockIcon,
  CloseIcon,
  CompassIcon,
  EditIcon,
  ExternalLinkIcon,
  FlagIcon,
  GoogleMark,
  GrandPianoIcon,
  HistoryIcon,
  LinkIcon,
  UndoIcon,
  UprightPianoIcon,
} from './Icons';

interface PianoDetailProps {
  t: Translations;
  piano: Piano;
  user: AuthUser | null;
  myCheckinCount: number;
  onCheckIn: (pianoId: string, opts: { piecePlayed?: string; note?: string }) => Promise<PianoCheckin>;
  onSignInGoogle: () => void;
  onBack: () => void;
  onEdit: () => void;
  onPianoUpdated: (updated: Piano) => void;
  onToast: (message: string) => void;
}

const ALL_ISSUES: IssueTag[] = [
  'out_of_tune',
  'sticky_keys',
  'dead_keys',
  'broken_pedal',
  'volume_muted',
  'weather_wear',
];

export function PianoDetail({
  t,
  piano,
  user,
  myCheckinCount,
  onCheckIn,
  onSignInGoogle,
  onBack,
  onEdit,
  onPianoUpdated,
  onToast,
}: PianoDetailProps) {
  const [tab, setTab] = useState<'overview' | 'history'>('overview');
  const [verifying, setVerifying] = useState(false);
  const [showCheckinTray, setShowCheckinTray] = useState(false);
  const [piecePlayed, setPiecePlayed] = useState('');
  const [checkinNote, setCheckinNote] = useState('');
  const [submittingCheckin, setSubmittingCheckin] = useState(false);
  const [recentCheckins, setRecentCheckins] = useState<PianoCheckin[]>([]);
  const [showReport, setShowReport] = useState(false);
  const [reportStatus, setReportStatus] = useState<PianoStatus>(piano.status);
  const [reportRating, setReportRating] = useState<number>(piano.conditionRating ?? 4);
  const [reportIssues, setReportIssues] = useState<IssueTag[]>(piano.issueTags);
  const [reportNotes, setReportNotes] = useState<string>('');
  const [reportError, setReportError] = useState<string | null>(null);

  const [photos, setPhotos] = useState<PianoPhoto[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const [revisions, setRevisions] = useState<PianoRevision[]>([]);
  const [loadingRev, setLoadingRev] = useState(false);
  const [revertingId, setRevertingId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setTab('overview');
    setShowCheckinTray(false);
    setPiecePlayed('');
    setCheckinNote('');
    setShowReport(false);
    setReportStatus(piano.status);
    setReportRating(piano.conditionRating ?? 4);
    setReportIssues(piano.issueTags);
    setReportNotes('');
    setReportError(null);

    let active = true;
    fetchPianoPhotos(piano.id).then((list) => {
      if (active) setPhotos(list);
    });
    fetchPianoCheckins(piano.id).then((list) => {
      if (active) setRecentCheckins(list);
    });
    return () => {
      active = false;
    };
  }, [piano.id, piano.version]);

  useEffect(() => {
    if (tab !== 'history') return;
    setLoadingRev(true);
    fetchPianoRevisions(piano.id)
      .then((list) => setRevisions(list))
      .catch(() => setRevisions([]))
      .finally(() => setLoadingRev(false));
  }, [tab, piano.id, piano.version]);

  useEffect(() => {
    if (!lightboxUrl) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxUrl(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxUrl]);

  const openState = computeOpenState(piano.hours, piano.timezone, piano.status);
  const freshness = computeFreshness(piano.lastVerifiedAt);
  const days = getDaysSince(piano.lastVerifiedAt);

  const resolvedCover = resolveMediaUrl(piano.photoUrl);
  const galleryUrls = [
    ...photos.map((p) => resolveMediaUrl(p.url) ?? p.url),
    ...(resolvedCover && !photos.some((p) => (resolveMediaUrl(p.url) ?? p.url) === resolvedCover)
      ? [resolvedCover]
      : []),
  ];
  const heroPhoto = galleryUrls[0] ?? null;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const { photo, piano: updated } = await uploadPianoPhotoApi(piano.id, file);
      setPhotos((prev) => [photo, ...prev]);
      onPianoUpdated(updated);
      onToast(t.photoUploaded);
    } catch (err) {
      onToast((err as Error).message);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmitCheckin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingCheckin) return;
    setSubmittingCheckin(true);
    try {
      const saved = await onCheckIn(piano.id, {
        piecePlayed: piecePlayed.trim() || undefined,
        note: checkinNote.trim() || undefined,
      });
      setRecentCheckins((prev) => [saved, ...prev]);
      setShowCheckinTray(false);
      setPiecePlayed('');
      setCheckinNote('');
      onToast(t.checkInDone);
    } catch (err) {
      onToast((err as Error).message);
    } finally {
      setSubmittingCheckin(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifying(true);
    setReportError(null);
    try {
      const trimmedNote = reportNotes.trim();
      const updated = await verifyPianoApi(piano.id, {
        status: reportStatus,
        conditionRating: reportStatus === 'removed' ? null : reportRating,
        ...(trimmedNote ? { conditionNotes: trimmedNote } : {}),
        issueTags: reportIssues,
        editorName: getSavedNickname() || undefined,
        summary: `Updated status (${t.statusLabel[reportStatus]})`,
      });
      onPianoUpdated(updated);
      setShowReport(false);
      onToast(t.verifiedThanks);
    } catch (err) {
      setReportError((err as Error).message);
    } finally {
      setVerifying(false);
    }
  };

  const handleRevert = async (revisionId: string) => {
    setRevertingId(revisionId);
    try {
      const updated = await revertPianoApi(
        piano.id,
        revisionId,
        getSavedNickname() || undefined
      );
      onPianoUpdated(updated);
      onToast(t.revertedToast);
    } catch (err) {
      onToast((err as Error).message);
    } finally {
      setRevertingId(null);
    }
  };

  const handleCopyLink = async () => {
    const base = import.meta.env.BASE_URL || '/';
    const shareUrl =
      base !== '/'
        ? `${window.location.origin}${base}?p=${encodeURIComponent(piano.slug)}`
        : `${window.location.origin}/p/${encodeURIComponent(piano.slug)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onToast(t.linkCopied);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onToast(shareUrl);
    }
  };

  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${piano.lat},${piano.lng}`;
  const appleMapsUrl = `https://maps.apple.com/?ll=${piano.lat},${piano.lng}&q=${encodeURIComponent(
    piano.name
  )}`;

  // Build only known rule cells so sparse entries stay clean instead of full of "Unknown"
  const ruleItems: Array<{ label: string; value: string; cls?: string }> = [];
  if (piano.rules.timeLimitMinutes) {
    ruleItems.push({ label: t.timeLimit, value: t.minutesPerTurn(piano.rules.timeLimitMinutes) });
  }
  if (piano.accessType !== 'free') {
    ruleItems.push({
      label: t.accessEntry,
      value: t.accessLabel[piano.accessType],
      cls: 'text-[var(--status-limited)]',
    });
  } else {
    ruleItems.push({ label: t.accessEntry, value: t.accessLabel.free });
  }
  ruleItems.push({
    label: t.environmentLabel,
    value: piano.isIndoor ? t.indoor : t.outdoor,
  });
  if (piano.rules.weatherDependent) {
    ruleItems.push({ label: t.weatherLabel, value: t.weatherSensitive });
  }
  if (piano.rules.duetAllowed !== null) {
    ruleItems.push({
      label: t.duetLabel,
      value: piano.rules.duetAllowed ? t.allowed : t.notAllowed,
      cls: piano.rules.duetAllowed ? 'text-[var(--status-active)]' : 'text-[var(--ink-tertiary)]',
    });
  }
  if (piano.rules.otherInstrumentsAllowed !== null) {
    ruleItems.push({
      label: t.ensembleLabel,
      value: piano.rules.otherInstrumentsAllowed ? t.allowed : t.notAllowed,
      cls: piano.rules.otherInstrumentsAllowed
        ? 'text-[var(--status-active)]'
        : 'text-[var(--ink-tertiary)]',
    });
  }
  if (piano.rules.singingAllowed !== null) {
    ruleItems.push({
      label: t.singingLabel,
      value: piano.rules.singingAllowed ? t.allowed : t.notAllowed,
      cls: piano.rules.singingAllowed ? 'text-[var(--status-active)]' : 'text-[var(--ink-tertiary)]',
    });
  }
  if (piano.rules.filmingAllowed !== null) {
    ruleItems.push({
      label: t.filmingLabel,
      value: piano.rules.filmingAllowed ? t.allowed : t.notAllowed,
      cls: piano.rules.filmingAllowed ? 'text-[var(--status-active)]' : 'text-[var(--ink-tertiary)]',
    });
  }

  const hasHoursInfo = Boolean(piano.hours.is24h || piano.hours.summary || piano.hours.days);
  const hasInstrumentInfo = Boolean(
    piano.brand ||
      piano.model ||
      piano.finish ||
      piano.conditionRating ||
      piano.conditionNotes ||
      piano.issueTags.length > 0
  );
  const isSparseEntry = !piano.microLocation && !hasHoursInfo && !piano.brand;

  return (
    <div className="flex flex-col">
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        onChange={handlePhotoUpload}
        className="hidden"
      />

      {/* Sticky Top Sub-Nav */}
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-3 py-2 backdrop-blur-sm">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[12.5px] font-medium text-[var(--ink-secondary)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
        >
          <ArrowLeftIcon size={15} />
          <span>{t.backToList}</span>
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTab('overview')}
            className={`rounded-md px-2.5 py-1 text-[12px] font-medium transition ${
              tab === 'overview'
                ? 'bg-[var(--bg-subtle)] text-[var(--ink-primary)]'
                : 'text-[var(--ink-tertiary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            {t.overviewTab}
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[12px] font-medium transition ${
              tab === 'history'
                ? 'bg-[var(--bg-subtle)] text-[var(--ink-primary)]'
                : 'text-[var(--ink-tertiary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <HistoryIcon size={13} />
            <span>{t.historyTab}</span>
            <span className="font-mono-tabular text-[10.5px] text-[var(--ink-tertiary)]">
              v{piano.version}
            </span>
          </button>
        </div>
      </div>

      {/* Uploaded Photo Cover & Gallery Strip */}
      {heroPhoto && tab === 'overview' && (
        <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
          <button
            type="button"
            onClick={() => setLightboxUrl(heroPhoto)}
            className="block w-full overflow-hidden focus:outline-none"
          >
            <img
              src={heroPhoto}
              alt={piano.name}
              className="h-44 w-full object-cover transition duration-300 hover:scale-[1.02]"
            />
          </button>
          {galleryUrls.length > 1 && (
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-3 py-2">
              {galleryUrls.map((url) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setLightboxUrl(url)}
                  className="h-12 w-16 shrink-0 overflow-hidden rounded border border-[var(--border-hairline)]"
                >
                  <img src={url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Editorial Dossier Header */}
      <div className="border-b border-[var(--border-hairline)] px-4 pt-4 pb-3.5">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${
              piano.status === 'active'
                ? freshness === 'stale'
                  ? 'bg-[var(--status-stale-soft)] text-[var(--status-stale)]'
                  : 'bg-[var(--status-active-soft)] text-[var(--status-active)]'
                : piano.status === 'removed'
                  ? 'bg-[var(--status-removed-soft)] text-[var(--status-removed)]'
                  : 'bg-[var(--status-limited-soft)] text-[var(--status-limited)]'
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {piano.status === 'active' && freshness === 'stale'
              ? `${t.statusLabel[piano.status]} · ${t.staleListingHint}`
              : t.statusLabel[piano.status]}
          </span>

          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[var(--ink-secondary)]">
            {piano.pianoType === 'grand' ? (
              <GrandPianoIcon size={12} />
            ) : (
              <UprightPianoIcon size={12} />
            )}
            {t.typeLabel[piano.pianoType]}
          </span>

          <span className="font-mono-tabular ml-auto text-[11px] text-[var(--ink-tertiary)]">
            {days === null
              ? t.unverifiedDate
              : days === 0
                ? t.verifiedToday
                : t.verifiedDaysAgo(days)}
          </span>
        </div>

        <h1 className="font-editorial mt-2 text-[21px] font-semibold leading-[1.24] tracking-[-0.015em] text-[var(--ink-primary)]">
          {piano.name}
        </h1>

        {piano.nameEn && piano.nameEn !== piano.name && (
          <div className="mt-0.5 text-[12.5px] text-[var(--ink-secondary)]">{piano.nameEn}</div>
        )}

        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[var(--ink-tertiary)]">
          <span>
            {[piano.district, piano.city, piano.country].filter(Boolean).join(' · ')}
          </span>
          <span>·</span>
          <span className="tabular-nums">{t.verifiedCount(piano.verifiedCount)}</span>
        </div>

        {/* Clean Action Strip: Check-in, Photo, Edit, Report (whitespace-nowrap prevents 360px 2-line breaks!) */}
        <div className="mt-3.5 flex flex-wrap gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => {
              setShowCheckinTray((v) => !v);
              setShowReport(false);
            }}
            className={`flex h-9 min-w-[104px] flex-1 items-center justify-center gap-1.5 rounded-md border px-2.5 text-[12px] font-medium whitespace-nowrap transition sm:px-3 sm:text-[12.5px] ${
              myCheckinCount > 0
                ? 'border-[var(--status-active)] bg-[var(--status-active-soft)] text-[var(--status-active)] hover:opacity-90'
                : 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)] hover:opacity-90'
            }`}
          >
            <CheckCircleIcon size={14.5} className="shrink-0" />
            <span>
              {myCheckinCount > 0 ? t.checkedInCount(myCheckinCount) : t.checkInAction}
            </span>
          </button>

          <button
            type="button"
            disabled={uploadingPhoto}
            onClick={() => photoInputRef.current?.click()}
            className="flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-[12px] font-medium whitespace-nowrap text-[var(--ink-primary)] transition hover:bg-[var(--bg-hover)] disabled:opacity-60 sm:px-3"
          >
            <CameraIcon size={14} className="shrink-0" />
            <span>{uploadingPhoto ? t.uploadingPhoto : t.addPhoto}</span>
          </button>

          <button
            type="button"
            onClick={onEdit}
            className="flex h-9 shrink-0 items-center justify-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 text-[12px] font-medium whitespace-nowrap text-[var(--ink-primary)] transition hover:bg-[var(--bg-hover)] sm:gap-1.5 sm:px-3"
          >
            <EditIcon size={13.5} className="shrink-0" />
            <span>{t.editLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowReport((v) => !v);
              setShowCheckinTray(false);
            }}
            title={t.reportStatus}
            aria-label={t.reportStatus}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md border transition ${
              showReport
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <FlagIcon size={14} />
          </button>
        </div>

        {/* Lightweight Inline Check-In Tray (Zero login required, optional Google sync) */}
        {showCheckinTray && (
          <form
            onSubmit={handleSubmitCheckin}
            className="mt-3 space-y-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-3 text-[12.5px]"
          >
            <input
              type="text"
              value={piecePlayed}
              onChange={(e) => setPiecePlayed(e.target.value)}
              placeholder={t.piecePlayedPlaceholder}
              className="editor-input"
            />
            <input
              type="text"
              value={checkinNote}
              onChange={(e) => setCheckinNote(e.target.value)}
              placeholder={t.checkinNotePlaceholder}
              className="editor-input"
            />
            <div className="flex items-center justify-between gap-2 pt-0.5">
              {!user ? (
                <button
                  type="button"
                  onClick={onSignInGoogle}
                  className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                >
                  <GoogleMark size={13} />
                  <span>{t.signInGoogle}</span>
                </button>
              ) : (
                <span className="truncate text-[11px] text-[var(--ink-tertiary)]">
                  {user.displayName}
                </span>
              )}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowCheckinTray(false)}
                  className="rounded px-2.5 py-1 text-[12px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={submittingCheckin}
                  className="rounded bg-[var(--accent)] px-3 py-1 text-[12px] font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-60"
                >
                  {submittingCheckin ? t.saving : t.submitCheckin}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Inline Quick Condition Report */}
        {showReport && (
          <form
            onSubmit={handleSubmitReport}
            className="mt-3 rounded-md border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-3 text-[12.5px]"
          >
            <div className="font-semibold text-[var(--ink-primary)]">{t.reportDialogTitle}</div>

            <div className="mt-2.5 grid grid-cols-2 gap-1.5">
              {(['active', 'limited', 'temporarily_closed', 'removed'] as PianoStatus[]).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setReportStatus(st)}
                    className={`rounded border px-2 py-1.5 text-[11.5px] font-medium transition ${
                      reportStatus === st
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]'
                    }`}
                  >
                    {t.statusLabel[st]}
                  </button>
                )
              )}
            </div>

            {reportStatus !== 'removed' && (
              <>
                <div className="mt-2.5">
                  <div className="mb-1 flex items-center justify-between text-[11.5px] text-[var(--ink-secondary)]">
                    <span>{t.tuningRating}</span>
                    <span className="font-mono-tabular font-medium text-[var(--ink-primary)]">
                      {reportRating}/5 · {t.conditionScale[reportRating]}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setReportRating(n)}
                        className={`font-mono-tabular h-7 rounded border text-[12px] font-medium ${
                          reportRating === n
                            ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-2.5">
                  <div className="mb-1 text-[11px] font-medium text-[var(--ink-secondary)]">
                    {t.knownIssues}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {ALL_ISSUES.map((tag) => {
                      const active = reportIssues.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() =>
                            setReportIssues(
                              active
                                ? reportIssues.filter((x) => x !== tag)
                                : [...reportIssues, tag]
                            )
                          }
                          className={`truncate rounded-md border px-2 py-1 text-center text-[11px] transition ${
                            active
                              ? 'border-[var(--status-limited)] bg-[var(--status-limited-soft)] font-medium text-[var(--status-limited)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]'
                          }`}
                        >
                          {t.issueLabel[tag]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            <label className="mt-2.5 block">
              <div className="mb-1 text-[11px] font-medium text-[var(--ink-secondary)]">
                {t.reportNoteLabel}
              </div>
              <textarea
                rows={2}
                value={reportNotes}
                onChange={(e) => setReportNotes(e.target.value)}
                placeholder={t.quickNotePlaceholder}
                className="editor-input"
              />
            </label>

            {reportError && (
              <div className="mt-2 text-[11.5px] text-[var(--status-removed)]">{reportError}</div>
            )}

            <div className="mt-2.5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowReport(false)}
                className="rounded px-2.5 py-1 text-[12px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={verifying}
                className="rounded bg-[var(--accent)] px-3 py-1 text-[12px] font-medium text-white hover:bg-[var(--accent-hover)]"
              >
                {verifying ? t.saving : t.submitReport}
              </button>
            </div>
          </form>
        )}
      </div>

      {tab === 'overview' ? (
        <div className="divide-y divide-[var(--border-hairline)]">
          {/* Exact Location & Navigation */}
          <section className="px-4 py-3.5">
            {(piano.microLocation || piano.address) && (
              <>
                <div className="text-[10.5px] font-semibold tracking-[0.07em] text-[var(--ink-tertiary)] uppercase">
                  {t.exactSpot}
                </div>
                <div className="mt-2 rounded-r-md border-l-2 border-[var(--accent)] bg-[var(--bg-subtle)] px-3 py-2.5">
                  {piano.microLocation && (
                    <p className="text-[13px] font-medium leading-relaxed text-[var(--ink-primary)]">
                      {piano.microLocation}
                    </p>
                  )}
                  {piano.address && (
                    <p
                      className={`${
                        piano.microLocation ? 'mt-1 text-[11.5px] text-[var(--ink-tertiary)]' : 'text-[12.5px] text-[var(--ink-primary)]'
                      }`}
                    >
                      {piano.address}
                    </p>
                  )}
                </div>
              </>
            )}

            <div className={`${piano.microLocation || piano.address ? 'mt-2.5' : ''} flex flex-wrap gap-1.5`}>
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[12px] font-medium text-[var(--ink-primary)] transition hover:bg-[var(--bg-hover)]"
              >
                <CompassIcon size={13.5} className="text-[var(--accent)]" />
                <span>{t.navigateGoogle}</span>
                <ExternalLinkIcon size={11.5} className="text-[var(--ink-tertiary)]" />
              </a>
              <a
                href={appleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[12px] font-medium text-[var(--ink-primary)] transition hover:bg-[var(--bg-hover)]"
              >
                <span>{t.navigateApple}</span>
                <ExternalLinkIcon size={12} className="text-[var(--ink-tertiary)]" />
              </a>
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[12px] font-medium text-[var(--ink-primary)] transition hover:bg-[var(--bg-hover)]"
              >
                <LinkIcon size={13} className="text-[var(--ink-tertiary)]" />
                <span>{copied ? t.linkCopied : t.copyLink}</span>
              </button>
            </div>
          </section>

          {/* Opening Hours (only shown when recorded) */}
          {hasHoursInfo && (
            <section className="px-4 py-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-semibold tracking-[0.07em] text-[var(--ink-tertiary)] uppercase">
                  {t.openingHours}
                </span>
                <span className="font-mono-tabular flex items-center gap-1 text-[11px] text-[var(--ink-tertiary)]">
                  <ClockIcon size={12} />
                  {t.localTime(openState.localTimeLabel)}
                </span>
              </div>

              <div className="mt-2 flex items-baseline justify-between gap-2">
                <div className="flex items-center gap-2">
                  {openState.isOpen !== null && (
                    <span
                      className={`text-[13px] font-semibold ${
                        openState.isOpen
                          ? 'text-[var(--status-active)]'
                          : 'text-[var(--status-removed)]'
                      }`}
                    >
                      {openState.isOpen ? t.openNow : t.closedNow}
                    </span>
                  )}
                  {openState.closesAt && (
                    <span className="font-mono-tabular text-[12px] text-[var(--ink-secondary)]">
                      · {t.closesAt(openState.closesAt)}
                    </span>
                  )}
                  {!openState.isOpen && openState.opensAt && (
                    <span className="font-mono-tabular text-[12px] text-[var(--ink-secondary)]">
                      · {t.opensAt(openState.opensAt)}
                    </span>
                  )}
                </div>
                {piano.hours.summary && (
                  <span className="font-mono-tabular text-[12px] text-[var(--ink-primary)]">
                    {piano.hours.summary}
                  </span>
                )}
              </div>
              {piano.hours.note && (
                <p className="mt-1 text-[12px] text-[var(--ink-secondary)]">{piano.hours.note}</p>
              )}
            </section>
          )}

          {/* Instrument & Condition (only shown when populated) */}
          {hasInstrumentInfo && (
            <section className="px-4 py-3.5">
              <div className="text-[10.5px] font-semibold tracking-[0.07em] text-[var(--ink-tertiary)] uppercase">
                {t.instrumentSpecs}
              </div>

              {(piano.brand || piano.model || piano.finish) && (
                <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2 text-[12.5px]">
                  {(piano.brand || piano.model) && (
                    <div>
                      <div className="text-[11px] text-[var(--ink-tertiary)]">{t.brandModel}</div>
                      <div className="mt-0.5 font-medium text-[var(--ink-primary)]">
                        {[piano.brand, piano.model].filter(Boolean).join(' ')}
                      </div>
                    </div>
                  )}
                  {piano.finish && (
                    <div>
                      <div className="text-[11px] text-[var(--ink-tertiary)]">{t.finishLabel}</div>
                      <div className="mt-0.5 font-medium text-[var(--ink-primary)]">
                        {piano.finish}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {piano.conditionRating && (
                <div className="mt-3">
                  <div className="flex items-center justify-between text-[11.5px]">
                    <span className="text-[var(--ink-tertiary)]">{t.conditionLabel}</span>
                    <span className="font-medium text-[var(--ink-primary)]">
                      <span className="font-mono-tabular">{piano.conditionRating}/5</span> ·{' '}
                      {t.conditionScale[piano.conditionRating]}
                    </span>
                  </div>
                  <div className="mt-1.5 grid grid-cols-5 gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <span
                        key={n}
                        className="h-1.5 rounded-sm"
                        style={{
                          backgroundColor:
                            n <= (piano.conditionRating ?? 0)
                              ? piano.conditionRating! >= 4
                                ? 'var(--status-active)'
                                : piano.conditionRating === 3
                                  ? 'var(--status-limited)'
                                  : 'var(--status-removed)'
                              : 'var(--bg-hover)',
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {piano.issueTags.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {piano.issueTags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-[var(--status-limited-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--status-limited)]"
                    >
                      {t.issueLabel[tag]}
                    </span>
                  ))}
                </div>
              )}

              {piano.conditionNotes && (
                <p className="mt-2.5 text-[12.5px] leading-relaxed text-[var(--ink-secondary)]">
                  {piano.conditionNotes}
                </p>
              )}
            </section>
          )}

          {/* Local Rules Matrix (clean, only known items) */}
          <section className="px-4 py-3.5">
            <div className="text-[10.5px] font-semibold tracking-[0.07em] text-[var(--ink-tertiary)] uppercase">
              {t.localRules}
            </div>

            <dl className="mt-2.5 grid grid-cols-2 gap-px overflow-hidden rounded-md border border-[var(--border-hairline)] bg-[var(--border-hairline)] text-[12px]">
              {ruleItems.map((item, idx) => {
                const spanFull = idx === ruleItems.length - 1 && ruleItems.length % 2 === 1;
                return (
                  <div
                    key={item.label}
                    className={`bg-[var(--bg-surface)] px-2.5 py-2 ${spanFull ? 'col-span-2' : ''}`}
                  >
                    <dt className="text-[10.5px] text-[var(--ink-tertiary)]">{item.label}</dt>
                    <dd className={`mt-0.5 font-medium ${item.cls ?? 'text-[var(--ink-primary)]'}`}>
                      {item.value}
                    </dd>
                  </div>
                );
              })}
            </dl>

            {piano.rules.notes && (
              <p className="mt-2.5 text-[12.5px] leading-relaxed text-[var(--ink-secondary)]">
                {piano.rules.notes}
              </p>
            )}

            {isSparseEntry && (
              <div className="mt-3 flex items-center justify-between rounded-md bg-[var(--bg-subtle)] px-3 py-2 text-[12px]">
                <span className="text-[var(--ink-secondary)]">{t.sparseDetailsPrompt}</span>
                <button
                  type="button"
                  onClick={onEdit}
                  className="shrink-0 font-medium text-[var(--accent)] hover:underline"
                >
                  {t.editLabel}
                </button>
              </div>
            )}

            <div className="mt-3 flex items-center justify-between border-t border-[var(--border-hairline)] pt-2.5 text-[11px] text-[var(--ink-tertiary)]">
              <span className="font-mono-tabular">
                {piano.lat.toFixed(5)}, {piano.lng.toFixed(5)}
              </span>
              {piano.sourceUrl && (
                <a
                  href={piano.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"
                >
                  <span>{t.officialLink}</span>
                  <ExternalLinkIcon size={11} />
                </a>
              )}
            </div>
          </section>

          {/* Subtle Recent Community Play Log (only shown when real check-ins exist) */}
          {recentCheckins.length > 0 && (
            <section className="px-4 py-3.5">
              <div className="text-[10.5px] font-semibold tracking-[0.07em] text-[var(--ink-tertiary)] uppercase">
                {t.recentCheckinsTitle}
              </div>
              <ul className="mt-2 space-y-2">
                {recentCheckins.slice(0, 6).map((ck) => (
                  <li
                    key={ck.id}
                    className="rounded-md bg-[var(--bg-subtle)]/75 px-3 py-2 text-[12px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-[var(--ink-primary)]">
                        {ck.displayName}
                      </span>
                      <span className="font-mono-tabular shrink-0 text-[10.5px] text-[var(--ink-tertiary)]">
                        {new Date(ck.playedAt).toLocaleDateString()}
                      </span>
                    </div>
                    {ck.piecePlayed && (
                      <div className="font-editorial mt-0.5 text-[12.5px] italic text-[var(--ink-primary)]">
                        ♪ {ck.piecePlayed}
                      </div>
                    )}
                    {ck.note && (
                      <p className="mt-0.5 text-[11.5px] text-[var(--ink-secondary)]">{ck.note}</p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      ) : (
        /* Revision History & 1-Click Restore */
        <div className="px-4 py-3.5">
          <div className="text-[12.5px] font-semibold text-[var(--ink-primary)]">
            {t.revisionHistoryTitle}
          </div>

          {loadingRev ? (
            <div className="mt-3 space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 animate-pulse rounded-md bg-[var(--bg-subtle)]" />
              ))}
            </div>
          ) : revisions.length === 0 ? (
            <div className="mt-3 text-[12.5px] text-[var(--ink-tertiary)]">{t.noRevisions}</div>
          ) : (
            <ol className="mt-3 space-y-2">
              {revisions.map((rev, idx) => (
                <li
                  key={rev.id}
                  className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-tabular rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ink-primary)]">
                        v{rev.version}
                      </span>
                      <span className="text-[12px] font-medium text-[var(--ink-primary)]">
                        {t.actionLabel[rev.action] ?? rev.action}
                      </span>
                    </div>
                    <span className="font-mono-tabular text-[10.5px] text-[var(--ink-tertiary)]">
                      {new Date(rev.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  {rev.summary && (
                    <p className="mt-1 text-[12px] text-[var(--ink-secondary)]">{rev.summary}</p>
                  )}

                  {rev.changedFields.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {rev.changedFields.slice(0, 6).map((field) => (
                        <span
                          key={field}
                          className="font-mono-tabular rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--ink-tertiary)]"
                        >
                          {field}
                        </span>
                      ))}
                    </div>
                  )}

                  {idx > 0 && rev.afterData && (
                    <div className="mt-2 border-t border-[var(--border-hairline)] pt-2">
                      <button
                        type="button"
                        disabled={revertingId === rev.id}
                        onClick={() => handleRevert(rev.id)}
                        className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--accent)] hover:underline disabled:opacity-50"
                      >
                        <UndoIcon size={12} />
                        <span>{revertingId === rev.id ? t.reverting : t.revertToVersion}</span>
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}

      {/* Fullscreen Photo Lightbox */}
      {lightboxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 backdrop-blur-xs"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label={t.closeDrawer}
            className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <CloseIcon size={18} />
          </button>
          <img
            src={lightboxUrl}
            alt={piano.name}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88dvh] max-w-[92vw] rounded-lg object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { computeOpenState, getDaysSince } from '../../shared/hours';
import type { IssueTag, Piano, PianoRevision, PianoStatus } from '../../shared/types';
import {
  fetchPianoRevisions,
  getSavedNickname,
  revertPianoApi,
  saveNickname,
  verifyPianoApi,
} from '../lib/api';
import type { Translations } from '../lib/i18n';
import {
  ArrowLeftIcon,
  CheckCircleIcon,
  ClockIcon,
  CompassIcon,
  EditIcon,
  ExternalLinkIcon,
  FlagIcon,
  GrandPianoIcon,
  HistoryIcon,
  LinkIcon,
  UndoIcon,
  UprightPianoIcon,
} from './Icons';

interface PianoDetailProps {
  t: Translations;
  piano: Piano;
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
  onBack,
  onEdit,
  onPianoUpdated,
  onToast,
}: PianoDetailProps) {
  const [tab, setTab] = useState<'overview' | 'history'>('overview');
  const [verifying, setVerifying] = useState(false);
  const [justVerified, setJustVerified] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [reportStatus, setReportStatus] = useState<PianoStatus>(piano.status);
  const [reportRating, setReportRating] = useState<number>(piano.conditionRating ?? 4);
  const [reportIssues, setReportIssues] = useState<IssueTag[]>(piano.issueTags);
  const [reportNotes, setReportNotes] = useState<string>(piano.conditionNotes ?? '');
  const [reportNickname, setReportNickname] = useState<string>(() => getSavedNickname());
  const [reportError, setReportError] = useState<string | null>(null);
  const [revisions, setRevisions] = useState<PianoRevision[]>([]);
  const [loadingRev, setLoadingRev] = useState(false);
  const [revertingId, setRevertingId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setTab('overview');
    setJustVerified(false);
    setShowReport(false);
    setReportStatus(piano.status);
    setReportRating(piano.conditionRating ?? 4);
    setReportIssues(piano.issueTags);
    setReportNotes(piano.conditionNotes ?? '');
    setReportError(null);
  }, [piano.id, piano.version]);

  useEffect(() => {
    if (tab !== 'history') return;
    setLoadingRev(true);
    fetchPianoRevisions(piano.id)
      .then((list) => setRevisions(list))
      .catch(() => setRevisions([]))
      .finally(() => setLoadingRev(false));
  }, [tab, piano.id, piano.version]);

  const openState = computeOpenState(piano.hours, piano.timezone, piano.status);
  const days = getDaysSince(piano.lastVerifiedAt);

  const handleQuickVerify = async () => {
    if (verifying) return;
    setVerifying(true);
    try {
      const updated = await verifyPianoApi(piano.id, {
        status: piano.status === 'removed' ? 'active' : piano.status,
        editorName: getSavedNickname() || undefined,
      });
      onPianoUpdated(updated);
      setJustVerified(true);
      onToast(t.verifiedThanks);
    } catch (err) {
      onToast((err as Error).message);
    } finally {
      setVerifying(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifying(true);
    setReportError(null);
    try {
      saveNickname(reportNickname);
      const updated = await verifyPianoApi(piano.id, {
        status: reportStatus,
        conditionRating: reportStatus === 'removed' ? null : reportRating,
        conditionNotes: reportNotes.trim() || null,
        issueTags: reportIssues,
        editorName: reportNickname.trim() || undefined,
        summary: `Condition report (${t.statusLabel[reportStatus]})`,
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
    const shareUrl = `${window.location.origin}/p/${piano.slug}`;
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

  const formatBool = (val: boolean | null) => {
    if (val === true) return { text: t.allowed, cls: 'text-[var(--status-active)]' };
    if (val === false) return { text: t.notAllowed, cls: 'text-[var(--ink-tertiary)]' };
    return { text: t.unknown, cls: 'text-[var(--ink-tertiary)]' };
  };

  return (
    <div className="flex flex-col">
      {/* Top Sticky Sub-Nav */}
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

      {/* Editorial Dossier Header */}
      <div className="border-b border-[var(--border-hairline)] px-4 pt-4 pb-3.5">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${
              piano.status === 'active'
                ? 'bg-[var(--status-active-soft)] text-[var(--status-active)]'
                : piano.status === 'removed'
                  ? 'bg-[var(--status-removed-soft)] text-[var(--status-removed)]'
                  : 'bg-[var(--status-limited-soft)] text-[var(--status-limited)]'
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {t.statusLabel[piano.status]}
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

        {/* Zero-Login Action Strip */}
        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={verifying}
            onClick={handleQuickVerify}
            className={`col-span-2 flex h-9 items-center justify-center gap-1.5 rounded-md border text-[12.5px] font-medium transition ${
              justVerified
                ? 'border-[var(--status-active)] bg-[var(--status-active-soft)] text-[var(--status-active)]'
                : 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)] hover:opacity-90'
            }`}
          >
            <CheckCircleIcon size={15} />
            <span>{justVerified ? t.verifiedThanks : t.verifyPlayable}</span>
          </button>

          <button
            type="button"
            onClick={onEdit}
            className="flex h-8.5 items-center justify-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[12px] font-medium text-[var(--ink-primary)] transition hover:bg-[var(--bg-hover)]"
          >
            <EditIcon size={13.5} />
            <span>{t.editNoLogin}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowReport((v) => !v)}
            className={`flex h-8.5 items-center justify-center gap-1.5 rounded-md border text-[12px] font-medium transition ${
              showReport
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]'
            }`}
          >
            <FlagIcon size={13.5} />
            <span>{t.reportStatus}</span>
          </button>
        </div>

        {/* Inline Quick Condition Report Form (Zero Login) */}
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
                  <div className="mb-1 text-[11.5px] text-[var(--ink-secondary)]">
                    {t.knownIssues}
                  </div>
                  <div className="flex flex-wrap gap-1">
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
                          className={`rounded-full border px-2 py-0.5 text-[11px] transition ${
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
                </div>
              </>
            )}

            <textarea
              rows={2}
              value={reportNotes}
              onChange={(e) => setReportNotes(e.target.value)}
              placeholder={t.quickNotePlaceholder}
              className="mt-2.5 w-full rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[12px] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)]"
            />

            <input
              type="text"
              value={reportNickname}
              onChange={(e) => setReportNickname(e.target.value)}
              placeholder={t.fieldEditorName}
              className="mt-2 w-full rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[12px] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)]"
            />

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
          {/* Last 50 Meters Callout + Navigation */}
          <section className="px-4 py-3.5">
            <div className="text-[10.5px] font-semibold tracking-[0.07em] text-[var(--ink-tertiary)] uppercase">
              {t.last50Meters}
            </div>

            <div className="mt-2 rounded-r-md border-l-2 border-[var(--accent)] bg-[var(--bg-subtle)] px-3 py-2.5">
              <p className="text-[13px] font-medium leading-relaxed text-[var(--ink-primary)]">
                {piano.microLocation || piano.address || `${piano.city}, ${piano.country}`}
              </p>
              {piano.address && piano.microLocation && (
                <p className="mt-1 text-[11.5px] text-[var(--ink-tertiary)]">{piano.address}</p>
              )}
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[12px] font-medium text-[var(--ink-primary)] transition hover:bg-[var(--bg-hover)]"
              >
                <CompassIcon size={13.5} className="text-[var(--accent)]" />
                <span>{t.navigateGoogle}</span>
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

          {/* Live Timezone-Aware Opening Hours */}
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
                <span
                  className={`text-[13px] font-semibold ${
                    openState.isOpen === true
                      ? 'text-[var(--status-active)]'
                      : openState.isOpen === false
                        ? 'text-[var(--status-removed)]'
                        : 'text-[var(--ink-secondary)]'
                  }`}
                >
                  {openState.isOpen === true
                    ? t.openNow
                    : openState.isOpen === false
                      ? t.closedNow
                      : t.hoursUnknown}
                </span>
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

          {/* Instrument & Tuning Condition */}
          <section className="px-4 py-3.5">
            <div className="text-[10.5px] font-semibold tracking-[0.07em] text-[var(--ink-tertiary)] uppercase">
              {t.instrumentSpecs}
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2 text-[12.5px]">
              <div>
                <div className="text-[11px] text-[var(--ink-tertiary)]">{t.brandModel}</div>
                <div className="mt-0.5 font-medium text-[var(--ink-primary)]">
                  {[piano.brand, piano.model].filter(Boolean).join(' ') || t.typeLabel[piano.pianoType]}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-[var(--ink-tertiary)]">{t.finishLabel}</div>
                <div className="mt-0.5 font-medium text-[var(--ink-primary)]">
                  {piano.finish || '—'}
                </div>
              </div>
            </div>

            {piano.conditionRating && (
              <div className="mt-3">
                <div className="flex items-center justify-between text-[11.5px]">
                  <span className="text-[var(--ink-tertiary)]">{t.conditionLabel}</span>
                  <span className="font-medium text-[var(--ink-primary)]">
                    <span className="font-mono-tabular">{piano.conditionRating}/5</span> ·{' '}
                    {t.conditionScale[piano.conditionRating]}
                  </span>
                </div>
                {/* Precision 5-Bar Acoustic Gauge (Non-Cliché) */}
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

          {/* Structured Local Rules Matrix */}
          <section className="px-4 py-3.5">
            <div className="text-[10.5px] font-semibold tracking-[0.07em] text-[var(--ink-tertiary)] uppercase">
              {t.localRules}
            </div>

            <dl className="mt-2.5 grid grid-cols-2 gap-px overflow-hidden rounded-md border border-[var(--border-hairline)] bg-[var(--border-hairline)] text-[12px]">
              <RuleCell
                label={t.timeLimit}
                value={
                  piano.rules.timeLimitMinutes
                    ? t.minutesPerTurn(piano.rules.timeLimitMinutes)
                    : t.noStrictLimit
                }
              />
              <RuleCell
                label={t.accessEntry}
                value={t.accessLabel[piano.accessType]}
                highlight={piano.accessType === 'ticket_gate'}
              />
              <RuleCell
                label={t.environmentLabel}
                value={piano.isIndoor ? t.indoor : t.outdoor}
              />
              <RuleCell
                label={t.weatherLabel}
                value={piano.rules.weatherDependent ? t.weatherSensitive : t.allWeather}
              />
              <RuleCell
                label={t.duetLabel}
                value={formatBool(piano.rules.duetAllowed).text}
                valueClass={formatBool(piano.rules.duetAllowed).cls}
              />
              <RuleCell
                label={t.ensembleLabel}
                value={formatBool(piano.rules.otherInstrumentsAllowed).text}
                valueClass={formatBool(piano.rules.otherInstrumentsAllowed).cls}
              />
              <RuleCell
                label={t.singingLabel}
                value={formatBool(piano.rules.singingAllowed).text}
                valueClass={formatBool(piano.rules.singingAllowed).cls}
              />
              <RuleCell
                label={t.filmingLabel}
                value={formatBool(piano.rules.filmingAllowed).text}
                valueClass={formatBool(piano.rules.filmingAllowed).cls}
              />
            </dl>

            {piano.rules.notes && (
              <div className="mt-3">
                <div className="text-[11px] font-medium text-[var(--ink-tertiary)]">
                  {t.etiquetteNotes}
                </div>
                <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--ink-secondary)]">
                  {piano.rules.notes}
                </p>
              </div>
            )}

            <div className="mt-3 flex items-center justify-between border-t border-[var(--border-hairline)] pt-2.5 text-[11px] text-[var(--ink-tertiary)]">
              <span className="font-mono-tabular">
                {piano.lat.toFixed(5)}, {piano.lng.toFixed(5)} · {piano.timezone}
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
        </div>
      ) : (
        /* Wikipedia-Grade Revision History & 1-Click Revert Tab */
        <div className="px-4 py-3.5">
          <div className="text-[12px] font-semibold text-[var(--ink-primary)]">
            {t.revisionHistoryTitle}
          </div>
          <p className="mt-0.5 text-[11.5px] leading-relaxed text-[var(--ink-tertiary)]">
            {t.revisionHistoryHint}
          </p>

          {loadingRev ? (
            <div className="mt-4 space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-md bg-[var(--bg-subtle)]" />
              ))}
            </div>
          ) : revisions.length === 0 ? (
            <div className="mt-4 text-[12.5px] text-[var(--ink-tertiary)]">{t.noRevisions}</div>
          ) : (
            <ol className="mt-3 space-y-2.5">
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

                  <div className="mt-1 text-[11.5px] text-[var(--ink-secondary)]">
                    {rev.editorName}{' '}
                    <span className="font-mono-tabular text-[10.5px] text-[var(--ink-tertiary)]">
                      #{rev.editorHash.slice(0, 6)}
                    </span>
                  </div>

                  {rev.summary && (
                    <p className="mt-1 text-[12px] text-[var(--ink-primary)]">{rev.summary}</p>
                  )}

                  {rev.changedFields.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {rev.changedFields.slice(0, 8).map((field) => (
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
                        <span>
                          {revertingId === rev.id ? t.reverting : t.revertToVersion}
                        </span>
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}

function RuleCell({
  label,
  value,
  valueClass,
  highlight,
}: {
  label: string;
  value: string;
  valueClass?: string;
  highlight?: boolean;
}) {
  return (
    <div className="bg-[var(--bg-surface)] px-2.5 py-2">
      <dt className="text-[10.5px] text-[var(--ink-tertiary)]">{label}</dt>
      <dd
        className={`mt-0.5 font-medium ${
          highlight ? 'text-[var(--status-limited)]' : valueClass ?? 'text-[var(--ink-primary)]'
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

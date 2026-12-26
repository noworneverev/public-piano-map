import { useState } from 'react';
import type { IssueTag, Piano, PianoStatus } from '../../shared/types';
import { getSavedNickname, verifyPianoApi } from '../lib/api';
import type { Translations } from '../lib/i18n';

const ALL_ISSUES: IssueTag[] = [
  'out_of_tune',
  'sticky_keys',
  'dead_keys',
  'broken_pedal',
  'volume_muted',
  'weather_wear',
];

interface QuickReportFormProps {
  t: Translations;
  piano: Piano;
  onSubmitted: (updated: Piano) => void;
  onCancel: () => void;
}

export function QuickReportForm({ t, piano, onSubmitted, onCancel }: QuickReportFormProps) {
  const [status, setStatus] = useState<PianoStatus>(
    piano.status === 'unverified' ? 'active' : piano.status
  );
  const [rating, setRating] = useState<number>(piano.conditionRating ?? 4);
  const [issues, setIssues] = useState<IssueTag[]>(piano.issueTags);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const trimmedNote = notes.trim();
      const updated = await verifyPianoApi(piano.id, {
        status,
        conditionRating: status === 'removed' ? null : rating,
        ...(trimmedNote ? { conditionNotes: trimmedNote } : {}),
        issueTags: issues,
        editorName: getSavedNickname() || undefined,
        summary: `Updated status (${t.statusLabel[status]})`,
      });
      onSubmitted(updated);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-3 rounded-md border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-3 text-[12.5px]"
    >
      <div className="font-semibold text-[var(--ink-primary)]">{t.reportDialogTitle}</div>

      <div className="mt-2.5 grid grid-cols-2 gap-1.5">
        {(['active', 'limited', 'temporarily_closed', 'removed'] as PianoStatus[]).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatus(st)}
            className={`rounded border px-2 py-1.5 text-[11.5px] font-medium transition ${
              status === st
                ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]'
            }`}
          >
            {t.statusLabel[st]}
          </button>
        ))}
      </div>

      {status !== 'removed' && (
        <>
          <div className="mt-2.5">
            <div className="mb-1 flex items-center justify-between text-[11.5px] text-[var(--ink-secondary)]">
              <span>{t.tuningRating}</span>
              <span className="font-mono-tabular font-medium text-[var(--ink-primary)]">
                {rating}/5 · {t.conditionScale[rating]}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className={`font-mono-tabular h-7 rounded border text-[12px] font-medium ${
                    rating === n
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
                const active = issues.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() =>
                      setIssues(active ? issues.filter((x) => x !== tag) : [...issues, tag])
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
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={t.quickNotePlaceholder}
          className="editor-input"
        />
      </label>

      {error && (
        <div className="mt-2 text-[11.5px] text-[var(--status-removed)]">{error}</div>
      )}

      <div className="mt-2.5 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded px-2.5 py-1 text-[12px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
        >
          {t.cancel}
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="rounded bg-[var(--accent)] px-3 py-1 text-[12px] font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-60"
        >
          {submitting ? t.saving : t.submitReport}
        </button>
      </div>
    </form>
  );
}

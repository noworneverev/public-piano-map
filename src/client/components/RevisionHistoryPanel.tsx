import { useEffect, useState } from 'react';
import type { Piano, PianoRevision } from '../../shared/types';
import { fetchPianoRevisions, getSavedNickname, revertPianoApi } from '../lib/api';
import type { Translations } from '../lib/i18n';
import { UndoIcon } from './Icons';

interface RevisionHistoryPanelProps {
  t: Translations;
  pianoId: string;
  pianoVersion: number;
  onReverted: (updated: Piano) => void;
  onToast: (message: string) => void;
}

export function RevisionHistoryPanel({
  t,
  pianoId,
  pianoVersion,
  onReverted,
  onToast,
}: RevisionHistoryPanelProps) {
  const [revisions, setRevisions] = useState<PianoRevision[]>([]);
  const [loading, setLoading] = useState(true);
  const [revertingId, setRevertingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchPianoRevisions(pianoId)
      .then((list) => {
        if (active) setRevisions(list);
      })
      .catch(() => {
        if (active) setRevisions([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pianoId, pianoVersion]);

  const handleRevert = async (revisionId: string) => {
    if (revertingId) return;
    setRevertingId(revisionId);
    try {
      const updated = await revertPianoApi(pianoId, revisionId, getSavedNickname() || undefined);
      onReverted(updated);
      onToast(t.revertedToast);
    } catch (err) {
      onToast((err as Error).message);
    } finally {
      setRevertingId(null);
    }
  };

  return (
    <div className="px-4 py-3.5">
      <div className="text-[12.5px] font-semibold text-[var(--ink-primary)]">
        {t.revisionHistoryTitle}
      </div>

      {loading ? (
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
  );
}

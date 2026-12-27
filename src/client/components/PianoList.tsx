import { useEffect, useState } from 'react';
import { computeFreshness, computeOpenState, formatDistance, getDaysSince } from '../../shared/hours';
import type { Piano } from '../../shared/types';
import { resolveMediaUrl } from '../lib/api';
import type { Translations } from '../lib/i18n';
import type { ScoredPiano } from '../lib/search';
import { GrandPianoIcon, PlusIcon, UprightPianoIcon } from './Icons';

interface PianoListProps {
  t: Translations;
  items: ScoredPiano[];
  totalWorldwide: number;
  selectedId: string | null;
  hoveredId: string | null;
  playedIds?: Set<string>;
  onSelect: (piano: Piano) => void;
  onHover: (id: string | null) => void;
  onStartAdd: () => void;
  onResetFilters: () => void;
  withinBounds: boolean;
}

const PAGE_SIZE = 60;

export function PianoList({
  t,
  items,
  totalWorldwide,
  selectedId,
  hoveredId,
  playedIds,
  onSelect,
  onHover,
  onStartAdd,
  onResetFilters,
  withinBounds,
}: PianoListProps) {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [items.length, withinBounds]);

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-start px-5 py-10">
        <div className="font-editorial text-[18px] font-medium text-[var(--ink-primary)]">
          {t.noResultsTitle}
        </div>
        <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--ink-secondary)]">
          {t.noResultsHint}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onResetFilters}
            className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-[12.5px] font-medium text-[var(--ink-primary)] transition hover:bg-[var(--bg-hover)]"
          >
            {t.resetFilters}
          </button>
          <button
            type="button"
            onClick={onStartAdd}
            className="flex items-center gap-1.5 rounded-md bg-[var(--accent)] px-3 py-1.5 text-[12.5px] font-medium text-white transition hover:bg-[var(--accent-hover)]"
          >
            <PlusIcon size={14} />
            <span>{t.addPiano}</span>
          </button>
        </div>
      </div>
    );
  }

  const shownItems = items.slice(0, visibleCount);
  const remaining = items.length - shownItems.length;

  return (
    <div className="flex flex-col">
      {/* Compact Cartographic Index Header (hidden on mobile where the sheet drag header already shows the count) */}
      <div className="hidden items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/65 px-4 py-2 text-[11.5px] text-[var(--ink-secondary)] md:flex">
        <span className="font-mono-tabular font-medium text-[var(--ink-primary)]">
          {withinBounds
            ? t.pianosInView(items.length)
            : `${items.length.toLocaleString()} / ${t.pianosWorldwide(totalWorldwide)}`}
        </span>
        {withinBounds && (
          <span className="font-mono-tabular text-[11px] text-[var(--ink-tertiary)]">
            {t.pianosWorldwide(totalWorldwide)}
          </span>
        )}
      </div>

      {/* Hairline-Separated Precision List */}
      <ul className="ui-divider-list divide-y divide-[var(--border-hairline)]">
        {shownItems.map(({ piano, distanceKm }) => {
          const openState = computeOpenState(piano.hours, piano.timezone, piano.status);
          const freshness = computeFreshness(piano.lastVerifiedAt);
          const days = getDaysSince(piano.lastVerifiedAt);
          const isSelected = selectedId === piano.id;
          const isHovered = hoveredId === piano.id;
          const isPlayed = playedIds?.has(piano.id) ?? false;

          const freshnessDot =
            piano.status === 'removed'
              ? 'var(--status-removed)'
              : piano.status === 'temporarily_closed' || piano.status === 'limited'
                ? 'var(--status-limited)'
                : freshness === 'fresh' || freshness === 'recent'
                  ? 'var(--status-active)'
                  : 'var(--status-stale)';

          return (
            <li key={piano.id}>
              <button
                type="button"
                onClick={() => onSelect(piano)}
                onMouseEnter={() => onHover(piano.id)}
                onMouseLeave={() => onHover(null)}
                className={`group flex w-full items-start gap-3 px-4 py-3 text-left transition ${
                  isSelected
                    ? 'bg-[var(--accent-soft)]'
                    : isHovered
                      ? 'bg-[var(--bg-subtle)]'
                      : 'hover:bg-[var(--bg-subtle)]'
                }`}
              >
                {/* Uploaded Photo Thumbnail or Piano Type Emblem */}
                {resolveMediaUrl(piano.photoUrl) ? (
                  <img
                    src={resolveMediaUrl(piano.photoUrl)!}
                    alt=""
                    loading="lazy"
                    className="mt-0.5 h-9 w-9 shrink-0 rounded-md border border-[var(--border-hairline)] object-cover"
                  />
                ) : (
                  <span
                    className={`ui-emblem mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${
                      piano.pianoType === 'grand'
                        ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)]'
                        : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)]'
                    }`}
                  >
                    {piano.pianoType === 'grand' ? (
                      <GrandPianoIcon size={15} />
                    ) : (
                      <UprightPianoIcon size={15} />
                    )}
                  </span>
                )}

                <div className="min-w-0 flex-1">
                  {/* Title + Played Gold Indicator + Distance */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      {isPlayed && (
                        <span
                          title={t.passportLabel}
                          className="h-2 w-2 shrink-0 rounded-full bg-[#d49b27]"
                        />
                      )}
                      <div className="truncate text-[13.5px] font-semibold leading-snug text-[var(--ink-primary)] group-hover:text-[var(--accent)]">
                        {piano.name}
                      </div>
                    </div>
                    {distanceKm !== null && (
                      <span className="font-mono-tabular shrink-0 pt-0.5 text-[11px] text-[var(--ink-tertiary)]">
                        {formatDistance(distanceKm)}
                      </span>
                    )}
                  </div>

                  {/* City + Open Status (omit empty hours clutter) */}
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px] text-[var(--ink-secondary)]">
                    <span>
                      {piano.city}, {piano.countryCode}
                    </span>
                    {piano.status === 'removed' ? (
                      <>
                        <span className="text-[var(--ink-tertiary)]">·</span>
                        <span className="font-medium text-[var(--status-removed)]">
                          {t.statusLabel.removed}
                        </span>
                      </>
                    ) : openState.isOpen === true ? (
                      <>
                        <span className="text-[var(--ink-tertiary)]">·</span>
                        <span className="font-medium text-[var(--status-active)]">
                          {t.openNow}
                          {openState.closesAt ? ` · ${openState.closesAt}` : ''}
                        </span>
                      </>
                    ) : openState.isOpen === false ? (
                      <>
                        <span className="text-[var(--ink-tertiary)]">·</span>
                        <span className="text-[var(--ink-tertiary)]">
                          {t.closedNow}
                          {openState.opensAt ? ` · ${t.opensAt(openState.opensAt)}` : ''}
                        </span>
                      </>
                    ) : null}
                  </div>

                  {/* Last 50 Meters Preview */}
                  {piano.microLocation && (
                    <p className="mt-1 line-clamp-1 text-[11.5px] text-[var(--ink-tertiary)]">
                      {piano.microLocation}
                    </p>
                  )}

                  {/* Bottom Spec Strip */}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[var(--ink-tertiary)]">
                    <span className="inline-flex items-center gap-1">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: freshnessDot }}
                      />
                      <span className="tabular-nums">
                        {days === null
                          ? t.unverifiedDate
                          : days === 0
                            ? t.verifiedToday
                            : t.verifiedDaysAgo(days)}
                      </span>
                    </span>

                    {piano.brand && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate font-medium text-[var(--ink-secondary)]">
                          {piano.brand}
                          {piano.model ? ` ${piano.model}` : ''}
                        </span>
                      </>
                    )}

                    {piano.conditionRating && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular text-[var(--ink-secondary)]">
                          {piano.conditionRating}/5
                        </span>
                      </>
                    )}

                    {piano.accessType === 'ticket_gate' && (
                      <span className="rounded bg-[var(--status-limited-soft)] px-1.5 py-0.2 text-[10.5px] font-medium text-[var(--status-limited)]">
                        {t.accessLabel.ticket_gate}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            </li>
          );
        })}
      </ul>

      {remaining > 0 && (
        <div className="border-t border-[var(--border-hairline)] p-3">
          <button
            type="button"
            onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
            className="font-mono-tabular w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-2 text-[12px] font-medium text-[var(--ink-primary)] transition hover:bg-[var(--bg-hover)]"
          >
            + {Math.min(PAGE_SIZE, remaining)} ({shownItems.length.toLocaleString()} /{' '}
            {items.length.toLocaleString()})
          </button>
        </div>
      )}
    </div>
  );
}

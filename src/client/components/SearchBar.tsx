import { useEffect, useRef, useState } from 'react';
import { computeOpenState } from '../../shared/hours';
import type { AuthUser, Locale, Piano, PianoType, SearchFilters } from '../../shared/types';
import type { Translations } from '../lib/i18n';
import {
  searchWorldwidePlaces,
  type PlaceSuggestion,
  type ScoredPiano,
} from '../lib/search';
import {
  CloseIcon,
  GitHubIcon,
  GrandPianoIcon,
  LocateIcon,
  PassportIcon,
  PianoKeysMark,
  PinPointIcon,
  SearchIcon,
  SlidersIcon,
  UprightPianoIcon,
} from './Icons';

interface SearchBarProps {
  t: Translations;
  locale: Locale;
  onChangeLocale: (next: Locale) => void;
  filters: SearchFilters;
  onChangeFilters: (next: SearchFilters) => void;
  onResetFilters: () => void;
  quickMatches: ScoredPiano[];
  onSelectPiano: (piano: Piano) => void;
  onSelectPlace: (place: PlaceSuggestion) => void;
  onResetToWorld: () => void;
  mobileTopActions?: React.ReactNode;
  canInstallPwa?: boolean;
  onInstallPwa?: () => void;
  playedCount?: number;
  user?: AuthUser | null;
  onOpenPassport?: () => void;
  onSearchFocus?: () => void;
  onNearbyOpenNow?: () => void;
}

export function SearchBar({
  t,
  locale,
  onChangeLocale,
  filters,
  onChangeFilters,
  onResetFilters,
  quickMatches,
  onSelectPiano,
  onSelectPlace,
  onResetToWorld,
  mobileTopActions,
  canInstallPwa,
  onInstallPwa,
  playedCount = 0,
  user,
  onOpenPassport,
  onSearchFocus,
  onNearbyOpenNow,
}: SearchBarProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [focused, setFocused] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [places, setPlaces] = useState<PlaceSuggestion[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);

  // Keyboard shortcut: "/" focuses search, "Escape" closes dropdown/popover
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === '/' && !inInput) {
        e.preventDefault();
        inputRef.current?.focus();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setFocused(false);
        setShowMore(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Close popovers on outside click
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setFocused(false);
        setShowMore(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  // Debounced Photon worldwide place lookup
  useEffect(() => {
    const q = filters.query.trim();
    if (q.length < 2) {
      setPlaces([]);
      return;
    }
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      searchWorldwidePlaces(q, ctrl.signal).then((res) => {
        if (!ctrl.signal.aborted) setPlaces(res);
      });
    }, 220);
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [filters.query]);

  const topPianos = filters.query.trim() ? quickMatches.slice(0, 5) : [];
  const totalItems = topPianos.length + places.length;
  const showDropdown = focused && filters.query.trim().length > 0 && totalItems > 0;

  useEffect(() => {
    setActiveIndex(-1);
  }, [filters.query]);

  const toggleType = (type: PianoType) => {
    const exists = filters.pianoTypes.includes(type);
    const pianoTypes = exists
      ? filters.pianoTypes.filter((x) => x !== type)
      : [...filters.pianoTypes, type];
    onChangeFilters({ ...filters, pianoTypes });
  };

  const extraFilterCount = [
    filters.playedOnly,
    filters.indoorOnly,
    filters.verifiedRecentOnly,
    filters.goodConditionOnly,
    filters.allowsEnsemble,
    filters.allowsFilming,
    filters.includeRemoved,
    filters.pianoTypes.includes('digital'),
  ].filter(Boolean).length;

  const anyFilterActive =
    filters.openNow ||
    filters.pianoTypes.length > 0 ||
    filters.indoorOnly ||
    filters.freeAccessOnly ||
    filters.playedOnly ||
    filters.verifiedRecentOnly ||
    extraFilterCount > 0;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showDropdown) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % totalItems);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? totalItems - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      if (activeIndex < topPianos.length) {
        onSelectPiano(topPianos[activeIndex].piano);
        setFocused(false);
        inputRef.current?.blur();
      } else {
        const place = places[activeIndex - topPianos.length];
        if (place) {
          onSelectPlace(place);
          setFocused(false);
          inputRef.current?.blur();
        }
      }
    }
  };

  return (
    <div
      ref={containerRef}
      className="pointer-events-auto flex w-full min-w-0 flex-col gap-2 md:w-[348px] md:flex-none lg:w-[396px]"
    >
      {/* Row 1: Unified Brand + Search Input (+ Mobile top actions right beside search so filter row below stays 100% full-width!) */}
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <div className="ui-control flex h-11 items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 shadow-[var(--shadow-control)] transition focus-within:border-[var(--accent)]">
            <button
              type="button"
              onClick={onResetToWorld}
              title={t.brand}
              className="flex shrink-0 items-center gap-1.5 rounded-md px-1 py-1 text-[var(--ink-primary)] transition hover:bg-[var(--bg-subtle)]"
            >
              <PianoKeysMark size={19} className="text-[var(--accent)]" />
              <span className="font-editorial hidden text-[15px] font-semibold tracking-[-0.015em] lg:inline">
                {t.brand}
              </span>
            </button>

            <span className="hidden h-5 w-px bg-[var(--border-hairline)] lg:block" />

            <SearchIcon size={15} className="shrink-0 text-[var(--ink-tertiary)]" />

            <input
              ref={inputRef}
              type="text"
              value={filters.query}
              onFocus={() => {
                setFocused(true);
                onSearchFocus?.();
              }}
              onKeyDown={handleKeyDown}
              onChange={(e) => onChangeFilters({ ...filters, query: e.target.value })}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchPlaceholder}
              className="search-bare-input h-full min-w-0 flex-1 bg-transparent text-[16px] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none md:text-[13.5px]"
            />

            {filters.query ? (
              <button
                type="button"
                onClick={() => {
                  onChangeFilters({ ...filters, query: '' });
                  inputRef.current?.focus();
                }}
                aria-label={t.clearSearch}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--ink-tertiary)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] md:h-7 md:w-7"
              >
                <CloseIcon size={14} />
              </button>
            ) : (
              <kbd className="font-mono-tabular hidden shrink-0 rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] text-[var(--ink-tertiary)] sm:inline-block">
                /
              </kbd>
            )}
          </div>

          {/* Instant Multi-Track Dropdown: Matching Pianos + Worldwide Places */}
          {showDropdown && (
            <div className="ui-popover atlas-scroll absolute top-[calc(100%+6px)] right-0 left-0 z-50 max-h-[60dvh] overflow-y-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-elevated)] py-1.5 shadow-[var(--shadow-panel)]">
            {topPianos.length > 0 && (
              <div>
                <div className="px-3 py-1 text-[10.5px] font-semibold tracking-[0.06em] text-[var(--ink-tertiary)] uppercase">
                  {t.matchingPianos}
                </div>
                {topPianos.map(({ piano }, idx) => {
                  const openState = computeOpenState(piano.hours, piano.timezone, piano.status);
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={piano.id}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        onSelectPiano(piano);
                        setFocused(false);
                        inputRef.current?.blur();
                      }}
                      className={`flex w-full items-start gap-2.5 px-3 py-2 text-left transition ${
                        isActive ? 'bg-[var(--bg-hover)]' : 'hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]">
                        {piano.pianoType === 'grand' ? (
                          <GrandPianoIcon size={13} />
                        ) : (
                          <UprightPianoIcon size={13} />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-medium text-[var(--ink-primary)]">
                          {piano.name}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-[var(--ink-tertiary)]">
                          <span className="truncate">
                            {piano.city}, {piano.country}
                          </span>
                          {piano.brand && (
                            <>
                              <span>·</span>
                              <span className="truncate">{piano.brand}</span>
                            </>
                          )}
                        </div>
                      </div>
                      {openState.isOpen !== null && (
                        <span
                          className={`mt-0.5 shrink-0 rounded-full px-1.5 py-0.5 text-[10.5px] font-medium ${
                            openState.isOpen
                              ? 'bg-[var(--status-active-soft)] text-[var(--status-active)]'
                              : 'bg-[var(--bg-subtle)] text-[var(--ink-tertiary)]'
                          }`}
                        >
                          {openState.isOpen ? t.openNow : t.closedNow}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {places.length > 0 && (
              <div className={topPianos.length > 0 ? 'mt-1 border-t border-[var(--border-hairline)] pt-1' : ''}>
                <div className="px-3 py-1 text-[10.5px] font-semibold tracking-[0.06em] text-[var(--ink-tertiary)] uppercase">
                  {t.jumpToPlace}
                </div>
                {places.map((place, pIdx) => {
                  const idx = topPianos.length + pIdx;
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={place.id}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        onSelectPlace(place);
                        setFocused(false);
                        inputRef.current?.blur();
                      }}
                      className={`flex w-full items-center gap-2.5 px-3 py-2 text-left transition ${
                        isActive ? 'bg-[var(--bg-hover)]' : 'hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <PinPointIcon size={15} className="shrink-0 text-[var(--accent)]" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-medium text-[var(--ink-primary)]">
                          {place.label}
                        </div>
                        {place.sublabel && (
                          <div className="truncate text-[11.5px] text-[var(--ink-tertiary)]">
                            {place.sublabel}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          )}
        </div>

        {mobileTopActions && <div className="flex shrink-0 items-center gap-1.5 md:hidden">{mobileTopActions}</div>}
      </div>

      {/* Tactile Quick-Filter Capsule Ribbon (smooth fade edge when scrolled on narrow / ja viewports) */}
      <div className="relative flex min-w-0 items-center gap-1.5">
        <div className="no-scrollbar filter-ribbon-mask flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pr-4 pb-0.5">
          <FilterChip
            active={filters.openNow}
            onClick={() => onChangeFilters({ ...filters, openNow: !filters.openNow })}
            dotColor="var(--status-active)"
          >
            {t.filterOpenNow}
          </FilterChip>

          <FilterChip
            active={filters.pianoTypes.includes('grand')}
            onClick={() => toggleType('grand')}
          >
            {t.filterGrand}
          </FilterChip>

          <FilterChip
            active={filters.pianoTypes.includes('upright')}
            onClick={() => toggleType('upright')}
          >
            {t.filterUpright}
          </FilterChip>

          <FilterChip
            active={filters.freeAccessOnly}
            onClick={() =>
              onChangeFilters({ ...filters, freeAccessOnly: !filters.freeAccessOnly })
            }
          >
            {t.filterFree}
          </FilterChip>
        </div>

        {/* More Filters Trigger */}
        <button
          type="button"
          onClick={() => setShowMore((v) => !v)}
          aria-expanded={showMore}
          className={`ui-chip flex h-7 shrink-0 items-center gap-1 rounded-full border px-2.5 text-[12px] font-medium whitespace-nowrap shadow-[var(--shadow-control)] ${
            showMore || extraFilterCount > 0
              ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)]'
              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]'
          }`}
        >
          <SlidersIcon size={13} />
          <span>{t.moreFilters}</span>
          {extraFilterCount > 0 && (
            <span className="font-mono-tabular ml-0.5 rounded-full bg-[var(--accent)] px-1.5 text-[10px] text-white">
              {extraFilterCount}
            </span>
          )}
        </button>

        {/* Structured Advanced Filters Popover */}
        {showMore && (
          <div className="ui-popover atlas-scroll absolute top-[calc(100%+6px)] right-0 z-50 max-h-[calc(100dvh-136px)] w-[min(300px,calc(100vw-24px))] overflow-y-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-elevated)] p-3.5 shadow-[var(--shadow-panel)]">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-[12px] font-semibold tracking-[0.04em] text-[var(--ink-secondary)] uppercase">
                {t.moreFilters}
              </span>
              {anyFilterActive && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="text-[12px] font-medium text-[var(--accent)] hover:underline"
                >
                  {t.resetFilters}
                </button>
              )}
            </div>

            <div className="space-y-2 text-[13px]">
              {onNearbyOpenNow && (
                <button
                  type="button"
                  onClick={() => {
                    setShowMore(false);
                    onNearbyOpenNow();
                  }}
                  className="mb-1 flex w-full items-center justify-center gap-1.5 rounded-md border border-[var(--status-active)]/40 bg-[var(--status-active-soft)] px-3 py-1.5 text-[12px] font-medium text-[var(--status-active)] transition hover:opacity-90"
                >
                  <LocateIcon size={13.5} />
                  <span>{t.nearbyOpenNow}</span>
                </button>
              )}
              {(playedCount > 0 || filters.playedOnly) && (
                <ToggleRow
                  label={t.filterPlayedOnly}
                  checked={filters.playedOnly}
                  onChange={(v) =>
                    onChangeFilters({
                      ...filters,
                      playedOnly: v,
                      withinBounds: v ? false : filters.withinBounds,
                    })
                  }
                />
              )}
              <ToggleRow
                label={t.filterIndoor}
                checked={filters.indoorOnly}
                onChange={(v) => onChangeFilters({ ...filters, indoorOnly: v })}
              />
              <ToggleRow
                label={t.filterVerified}
                checked={filters.verifiedRecentOnly}
                onChange={(v) => onChangeFilters({ ...filters, verifiedRecentOnly: v })}
              />
              <ToggleRow
                label={t.filterGoodCondition}
                checked={filters.goodConditionOnly}
                onChange={(v) => onChangeFilters({ ...filters, goodConditionOnly: v })}
              />
              <ToggleRow
                label={t.filterEnsemble}
                checked={filters.allowsEnsemble}
                onChange={(v) => onChangeFilters({ ...filters, allowsEnsemble: v })}
              />
              <ToggleRow
                label={t.filterFilming}
                checked={filters.allowsFilming}
                onChange={(v) => onChangeFilters({ ...filters, allowsFilming: v })}
              />
              <ToggleRow
                label={t.filterDigital}
                checked={filters.pianoTypes.includes('digital')}
                onChange={() => toggleType('digital')}
              />
              <ToggleRow
                label={t.withinMapArea}
                checked={filters.withinBounds}
                onChange={(v) => onChangeFilters({ ...filters, withinBounds: v })}
              />
              <ToggleRow
                label={t.filterIncludeRemoved}
                checked={filters.includeRemoved}
                onChange={(v) => onChangeFilters({ ...filters, includeRemoved: v })}
              />
            </div>

            <div className="mt-3 border-t border-[var(--border-hairline)] pt-2.5">
              <label className="mb-1 block text-[11px] font-medium text-[var(--ink-tertiary)]">
                {t.sortBy}
              </label>
              <select
                value={filters.sortBy}
                onChange={(e) =>
                  onChangeFilters({
                    ...filters,
                    sortBy: e.target.value as SearchFilters['sortBy'],
                  })
                }
                className="w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[16px] text-[var(--ink-primary)] md:text-[12.5px]"
              >
                <option value="relevance">{t.sortRelevance}</option>
                <option value="distance">{t.sortDistance}</option>
                <option value="freshness">{t.sortFreshness}</option>
                <option value="condition">{t.sortCondition}</option>
                <option value="verified">{t.sortVerified}</option>
              </select>
            </div>

            {/* Mobile Passport, Language & Links (visible below md: 768px to match desktop top-bar breakpoint!) */}
            <div className="mt-3 border-t border-[var(--border-hairline)] pt-2.5 md:hidden">
              {onOpenPassport && (
                <button
                  type="button"
                  onClick={() => {
                    setShowMore(false);
                    onOpenPassport();
                  }}
                  className="mb-2.5 flex w-full items-center justify-between rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-2 text-[12.5px] font-medium text-[var(--ink-primary)] transition hover:bg-[var(--bg-hover)]"
                >
                  <span className="flex items-center gap-2">
                    {user?.photoUrl ? (
                      <img
                        src={user.photoUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="h-5 w-5 rounded-full object-cover"
                      />
                    ) : (
                      <PassportIcon size={15} className="text-[var(--accent)]" />
                    )}
                    <span>{t.passportTitle}</span>
                  </span>
                  <span className="font-mono-tabular rounded-full bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] text-[var(--ink-secondary)]">
                    {playedCount}
                  </span>
                </button>
              )}
              <div className="mb-1.5 text-[11px] font-medium text-[var(--ink-tertiary)]">
                {t.languageLabel}
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { code: 'zh-TW', label: '繁體中文' },
                    { code: 'en', label: 'English' },
                    { code: 'ja', label: '日本語' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => onChangeLocale(item.code)}
                    className={`rounded py-1 text-[11.5px] font-medium transition ${
                      locale === item.code
                        ? 'bg-[var(--accent)] text-white'
                        : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <a
                href="https://github.com/noworneverev/public-piano-map"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2.5 flex items-center justify-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5 text-[11.5px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                <GitHubIcon size={13.5} />
                <span>GitHub</span>
              </a>
            </div>

            {canInstallPwa && onInstallPwa && (
              <div className="mt-2.5 border-t border-[var(--border-hairline)] pt-2.5">
                <button
                  type="button"
                  onClick={onInstallPwa}
                  className="w-full rounded-md bg-[var(--ink-primary)] py-2 text-[12px] font-medium text-[var(--bg-surface)] transition hover:opacity-90"
                >
                  {t.installApp}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  dotColor,
  children,
}: {
  active: boolean;
  onClick: () => void;
  dotColor?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`ui-chip flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-medium whitespace-nowrap shadow-[var(--shadow-control)] ${
        active
          ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)]'
          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]'
      }`}
    >
      {dotColor && (
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ backgroundColor: active ? '#4ade80' : dotColor }}
        />
      )}
      <span>{children}</span>
    </button>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-2 py-0.5">
      <span className="text-[var(--ink-primary)]">{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-[var(--accent)]"
      />
    </label>
  );
}

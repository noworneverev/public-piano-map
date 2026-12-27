import { useMemo, useRef } from 'react';
import type { AuthUser, Piano, PianoCheckin } from '../../shared/types';
import type { Translations } from '../lib/i18n';
import {
  ArrowLeftIcon,
  BookOpenIcon,
  DownloadIcon,
  GoogleMark,
  GrandPianoIcon,
  PianoKeysMark,
  TrashIcon,
  UprightPianoIcon,
} from './Icons';

interface PassportViewProps {
  t: Translations;
  user: AuthUser | null;
  signingIn: boolean;
  checkins: PianoCheckin[];
  pianoById: Map<string, Piano>;
  playedOnly: boolean;
  onTogglePlayedOnly: () => void;
  onOpenBooklet: () => void;
  onExportBackup: () => void;
  onImportBackup: (rawJson: string) => void;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onSelectPiano: (piano: Piano) => void;
  onDeleteCheckin: (id: string) => void;
  onBack: () => void;
}

export function PassportView({
  t,
  user,
  signingIn,
  checkins,
  pianoById,
  playedOnly,
  onTogglePlayedOnly,
  onOpenBooklet,
  onExportBackup,
  onImportBackup,
  onSignInGoogle,
  onSignOut,
  onSelectPiano,
  onDeleteCheckin,
  onBack,
}: PassportViewProps) {
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const stats = useMemo(() => {
    const pianoIds = new Set<string>();
    const cities = new Set<string>();
    const countries = new Set<string>();
    for (const c of checkins) {
      pianoIds.add(c.pianoId);
      const p = pianoById.get(c.pianoId);
      if (p) {
        if (p.city) cities.add(`${p.city}|${p.countryCode}`);
        if (p.countryCode) countries.add(p.countryCode);
      }
    }
    return {
      pianos: pianoIds.size,
      cities: cities.size,
      countries: countries.size,
    };
  }, [checkins, pianoById]);

  return (
    <div className="flex flex-col">
      {/* Top Bar */}
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-3 py-2 backdrop-blur-sm">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[12.5px] font-medium text-[var(--ink-secondary)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
        >
          <ArrowLeftIcon size={15} />
          <span>{t.backToList}</span>
        </button>

        <span className="font-editorial hidden text-[14.5px] font-semibold text-[var(--ink-primary)] md:inline">
          {t.passportTitle}
        </span>
        <span className="hidden w-12 md:inline" />
      </div>

      {/* Account & Cloud Sync Strip */}
      <div className="border-b border-[var(--border-hairline)] px-4 py-3.5">
        {user ? (
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              {user.photoUrl ? (
                <img
                  src={user.photoUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 shrink-0 rounded-full border border-[var(--border-hairline)] object-cover"
                />
              ) : (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--ink-primary)] text-[13px] font-semibold text-[var(--bg-surface)]">
                  {user.displayName.slice(0, 1).toUpperCase()}
                </span>
              )}
              <div className="min-w-0">
                <div className="truncate text-[13px] font-semibold text-[var(--ink-primary)]">
                  {user.displayName}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--status-active)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  <span className="truncate">{t.syncedCloud}</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="shrink-0 rounded-md border border-[var(--border-hairline)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--ink-secondary)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
            >
              {t.signOut}
            </button>
          </div>
        ) : (
          <div>
            <button
              type="button"
              disabled={signingIn}
              onClick={onSignInGoogle}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-3 text-[13px] font-medium text-[var(--ink-primary)] shadow-[var(--shadow-control)] transition hover:bg-[var(--bg-hover)] disabled:opacity-60"
            >
              <GoogleMark size={16} />
              <span>{t.signInGoogle}</span>
            </button>
            <p className="mt-2 text-[11.5px] leading-relaxed text-[var(--ink-tertiary)]">
              {t.localOnlyHint}
            </p>
          </div>
        )}

        {/* 3 Architectural KPI Counters */}
        <div className="mt-3.5 grid grid-cols-3 gap-px overflow-hidden rounded-md border border-[var(--border-hairline)] bg-[var(--border-hairline)] text-center">
          <div className="bg-[var(--bg-surface)] py-2.5">
            <div className="font-mono-tabular text-[18px] font-semibold text-[var(--ink-primary)]">
              {stats.pianos}
            </div>
            <div className="text-[10.5px] text-[var(--ink-tertiary)]">{t.statPianos}</div>
          </div>
          <div className="bg-[var(--bg-surface)] py-2.5">
            <div className="font-mono-tabular text-[18px] font-semibold text-[var(--ink-primary)]">
              {stats.cities}
            </div>
            <div className="text-[10.5px] text-[var(--ink-tertiary)]">{t.statCities}</div>
          </div>
          <div className="bg-[var(--bg-surface)] py-2.5">
            <div className="font-mono-tabular text-[18px] font-semibold text-[var(--ink-primary)]">
              {stats.countries}
            </div>
            <div className="text-[10.5px] text-[var(--ink-tertiary)]">{t.statCountries}</div>
          </div>
        </div>

        {/* Tactile Miniature Physical Passport Launcher */}
        <button
          type="button"
          onClick={onOpenBooklet}
          className="group mt-3.5 flex w-full items-center gap-3.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/75 px-3 py-2.5 text-left transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]"
        >
          {/* Authentic Miniature Hardcover Booklet Thumbnail with White Page Block Edge */}
          <span className="relative block h-12 w-9 shrink-0">
            <span
              aria-hidden="true"
              className="passport-closed-pages absolute inset-y-[2px] -right-[3px] w-[4px] rounded-r-[2px]"
            />
            <span className="passport-cover relative flex h-full w-full flex-col items-center justify-center rounded-r-[4px] rounded-l-[1.5px] border border-[#D5B56E]/40 text-[#E6CF94] transition-transform duration-200 group-hover:-translate-y-0.5">
              <PianoKeysMark size={14} />
              <span className="mt-1 h-[1.5px] w-4 bg-[#D5B56E]/60" />
            </span>
          </span>

          <div className="min-w-0 flex-1">
            <div className="font-editorial truncate text-[14px] font-semibold text-[var(--ink-primary)] group-hover:text-[var(--accent)]">
              {t.bookletOpenBtn}
            </div>
            <div className="font-mono-tabular mt-0.5 text-[11px] text-[var(--ink-tertiary)]">
              {t.bookletStampCount(checkins.length)}
            </div>
          </div>

          <BookOpenIcon
            size={15}
            className="shrink-0 text-[var(--ink-tertiary)] transition group-hover:text-[var(--ink-primary)]"
          />
        </button>

        {/* One-Click Map Filter: Show Only My Played Pianos */}
        {stats.pianos > 0 && (
          <button
            type="button"
            onClick={onTogglePlayedOnly}
            className={`mt-3 flex h-9 w-full items-center justify-center gap-2 rounded-md border text-[12.5px] font-medium transition ${
              playedOnly
                ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]'
            }`}
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: playedOnly ? '#ffffff' : '#d49b27' }}
            />
            <span>{t.filterPlayedOnly}</span>
          </button>
        )}
      </div>

      {/* Chronological Check-In Trail */}
      {checkins.length === 0 ? (
        <div className="px-5 py-10">
          <div className="font-editorial text-[17px] font-medium text-[var(--ink-primary)]">
            {t.passportEmptyTitle}
          </div>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--ink-secondary)]">
            {t.passportEmptyHint}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-[var(--border-hairline)]">
          {checkins.map((c) => {
            const piano = pianoById.get(c.pianoId);
            const dateStr = new Date(c.playedAt).toLocaleDateString();
            return (
              <li
                key={c.id}
                className="group flex items-start gap-2.5 px-4 py-3 transition hover:bg-[var(--bg-subtle)]"
              >
                <button
                  type="button"
                  disabled={!piano}
                  onClick={() => piano && onSelectPiano(piano)}
                  className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                >
                  <span
                    className={`ui-emblem mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${
                      piano?.pianoType === 'grand'
                        ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)]'
                        : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)]'
                    }`}
                  >
                    {piano?.pianoType === 'grand' ? (
                      <GrandPianoIcon size={13} />
                    ) : (
                      <UprightPianoIcon size={13} />
                    )}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold text-[var(--ink-primary)] group-hover:text-[var(--accent)]">
                      {piano?.name ?? c.pianoId}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-[var(--ink-tertiary)]">
                      {piano && (
                        <span>
                          {piano.city}, {piano.countryCode}
                        </span>
                      )}
                      <span>·</span>
                      <span className="font-mono-tabular">{dateStr}</span>
                    </div>
                    {c.piecePlayed && (
                      <div className="font-editorial mt-1 text-[12.5px] italic text-[var(--ink-primary)]">
                        ♪ {c.piecePlayed}
                      </div>
                    )}
                    {c.note && (
                      <p className="mt-0.5 text-[12px] leading-snug text-[var(--ink-secondary)]">
                        {c.note}
                      </p>
                    )}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteCheckin(c.id)}
                  title={t.removeCheckin}
                  aria-label={t.removeCheckin}
                  className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--ink-tertiary)] opacity-60 transition hover:bg-[var(--bg-hover)] hover:text-[var(--status-removed)] hover:opacity-100"
                >
                  <TrashIcon size={13.5} />
                </button>
              </li>
            );
          })}
          </ul>
        )}

      {/* Portable JSON Backup / Restore Strip (Zero-Login Data Ownership) */}
      <div className="mt-auto border-t border-[var(--border-hairline)] px-4 py-3">
        <input
          ref={importInputRef}
          type="file"
          accept="application/json,.json"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            const text = await file.text();
            onImportBackup(text);
          }}
          className="hidden"
        />
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={checkins.length === 0}
            onClick={onExportBackup}
            className="flex h-8 items-center justify-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 text-[11.5px] font-medium text-[var(--ink-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] disabled:opacity-45"
          >
            <DownloadIcon size={12.5} />
            <span>{t.backupExportBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="flex h-8 items-center justify-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 text-[11.5px] font-medium text-[var(--ink-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
          >
            <span>{t.backupImportBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

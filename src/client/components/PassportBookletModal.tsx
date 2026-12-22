import { useEffect, useMemo, useRef, useState } from 'react';
import type { AuthUser, Locale, Piano, PianoCheckin } from '../../shared/types';
import type { Translations } from '../lib/i18n';
import {
  buildMrzLines,
  buildPassportStamps,
  exportPassportSpreadPng,
  formatStampDate,
  getCustomHolderName,
  getPassportNumber,
  saveCustomHolderName,
  type PassportStampData,
} from '../lib/passportBooklet';
import {
  BookOpenIcon,
  CloseIcon,
  DownloadIcon,
  EditIcon,
  GoogleMark,
  PianoKeysMark,
} from './Icons';
import { EmptyStampSlot, PassportStamp } from './PassportStamp';

interface PassportBookletModalProps {
  open: boolean;
  t: Translations;
  locale: Locale;
  user: AuthUser | null;
  checkins: PianoCheckin[];
  pianoById: Map<string, Piano>;
  onClose: () => void;
  onSelectPiano: (piano: Piano) => void;
  onSignInGoogle: () => void;
  onToast: (message: string) => void;
}

export function PassportBookletModal({
  open,
  t,
  locale,
  user,
  checkins,
  pianoById,
  onClose,
  onSelectPiano,
  onSignInGoogle,
  onToast,
}: PassportBookletModalProps) {
  // 'cover' or opened interior pages
  const [view, setView] = useState<'cover' | 'open'>('cover');
  const [desktopSpread, setDesktopSpread] = useState(0);
  const [mobilePage, setMobilePage] = useState(0); // 0 = Holder page, 1+ = 6 stamps per page
  const [customName, setCustomName] = useState(() => getCustomHolderName());
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [exporting, setExporting] = useState(false);
  const swipeStartXRef = useRef<number | null>(null);

  const stamps = useMemo(() => buildPassportStamps(checkins, pianoById), [checkins, pianoById]);

  const { stats, countries, firstDate, latestDate } = useMemo(() => {
    const pianoIds = new Set<string>();
    const citySet = new Set<string>();
    const countrySet = new Set<string>();
    for (const c of checkins) {
      pianoIds.add(c.pianoId);
      const p = pianoById.get(c.pianoId);
      if (p) {
        if (p.city) citySet.add(`${p.city}|${p.countryCode}`);
        if (p.countryCode) countrySet.add(p.countryCode.toUpperCase());
      }
    }
    const sortedDates = checkins
      .map((c) => c.playedAt)
      .filter(Boolean)
      .sort();
    return {
      stats: {
        pianos: pianoIds.size,
        cities: citySet.size,
        countries: countrySet.size,
      },
      countries: Array.from(countrySet),
      firstDate: sortedDates.length > 0 ? formatStampDate(sortedDates[0]) : '—',
      latestDate:
        sortedDates.length > 0 ? formatStampDate(sortedDates[sortedDates.length - 1]) : '—',
    };
  }, [checkins, pianoById]);

  const passportNo = useMemo(() => getPassportNumber(user), [user]);
  const holderName = user?.displayName || customName || t.bookletDefaultHolder;
  const [mrz1, mrz2] = useMemo(
    () => buildMrzLines(holderName, passportNo, stats),
    [holderName, passportNo, stats]
  );

  const totalDesktopSpreads =
    stamps.length <= 6 ? 1 : 1 + Math.ceil((stamps.length - 6) / 12);
  const totalMobilePages = 1 + Math.max(1, Math.ceil(stamps.length / 6));

  // Reset pagination cleanly on reopen
  useEffect(() => {
    if (open) {
      setView('cover');
      setDesktopSpread(0);
      setMobilePage(0);
      setEditingName(false);
    }
  }, [open]);

  // Keyboard navigation: Escape closes, Left/Right flips pages
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (view === 'cover') {
          setView('open');
        } else {
          setDesktopSpread((s) => Math.min(totalDesktopSpreads - 1, s + 1));
          setMobilePage((p) => Math.min(totalMobilePages - 1, p + 1));
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (view === 'open') {
          const isMobile = window.innerWidth < 768;
          if (isMobile) {
            if (mobilePage === 0) setView('cover');
            else setMobilePage((p) => Math.max(0, p - 1));
          } else {
            if (desktopSpread === 0) setView('cover');
            else setDesktopSpread((s) => Math.max(0, s - 1));
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, view, desktopSpread, mobilePage, totalDesktopSpreads, totalMobilePages, onClose]);

  if (!open) return null;

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameDraft.trim();
    saveCustomHolderName(cleaned);
    setCustomName(cleaned);
    setEditingName(false);
  };

  const handleExportPng = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const stampPageOffset =
        typeof window !== 'undefined' && window.innerWidth < 768
          ? Math.max(0, mobilePage - 1)
          : desktopSpread === 0
            ? 0
            : (desktopSpread - 1) * 2 + 1;

      await exportPassportSpreadPng({
        holderName,
        passportNo,
        stats,
        countries,
        stamps,
        locale,
        pageOffset: stampPageOffset,
      });
      onToast(t.bookletExported);
    } catch {
      onToast('Export failed');
    } finally {
      setExporting(false);
    }
  };

  const handleStampClick = (stamp: PassportStampData) => {
    if (!stamp.piano) return;
    onClose();
    onSelectPiano(stamp.piano);
  };

  const handlePrevDesktop = () => {
    if (view === 'open' && desktopSpread === 0) setView('cover');
    else setDesktopSpread((s) => Math.max(0, s - 1));
  };

  const handleNextDesktop = () => {
    if (view === 'cover') setView('open');
    else setDesktopSpread((s) => Math.min(totalDesktopSpreads - 1, s + 1));
  };

  const handlePrevMobile = () => {
    if (view === 'open' && mobilePage === 0) setView('cover');
    else setMobilePage((p) => Math.max(0, p - 1));
  };

  const handleNextMobile = () => {
    if (view === 'cover') setView('open');
    else setMobilePage((p) => Math.min(totalMobilePages - 1, p + 1));
  };

  // Compute stamps shown on Desktop spread
  const desktopLeftStamps =
    desktopSpread === 0
      ? []
      : stamps.slice(6 + (desktopSpread - 1) * 12, 12 + (desktopSpread - 1) * 12);
  const desktopRightStamps =
    desktopSpread === 0
      ? stamps.slice(0, 6)
      : stamps.slice(12 + (desktopSpread - 1) * 12, 18 + (desktopSpread - 1) * 12);

  // Compute stamps shown on Mobile page (when mobilePage >= 1)
  const mobileStamps =
    mobilePage === 0 ? [] : stamps.slice((mobilePage - 1) * 6, mobilePage * 6);

  const renderHolderPage = (pageNum: string) => (
    <div className="passport-paper flex h-full flex-col justify-between p-5 text-[#171614] sm:p-6">
      <div>
        {/* Page Running Header */}
        <div className="font-mono-tabular flex items-center justify-between border-b border-[#171614]/12 pb-2 text-[10px] font-semibold tracking-[0.12em] text-[#7A746A] uppercase">
          <span>PUBLIC PIANO PASSPORT</span>
          <span>{pageNum}</span>
        </div>

        {/* Title + Holder Identity */}
        <div className="mt-4 flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="font-mono-tabular text-[9.5px] font-semibold tracking-[0.12em] text-[#7A746A] uppercase">
              {t.bookletHolderLabel}
            </div>

            {editingName ? (
              <form onSubmit={handleSaveName} className="mt-1 flex items-center gap-1.5">
                <input
                  type="text"
                  autoFocus
                  maxLength={32}
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder={t.bookletDefaultHolder}
                  className="w-full rounded border border-[#171614]/25 bg-white px-2 py-1 text-[16px] text-[#171614] md:text-[13.5px]"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded bg-[#171614] px-2.5 py-1 text-[11.5px] font-medium text-[#F7F3E9]"
                >
                  {t.saveChanges}
                </button>
              </form>
            ) : (
              <div className="mt-0.5 flex items-center gap-1.5">
                <span className="font-editorial truncate text-[21px] leading-tight font-semibold text-[#171614]">
                  {holderName}
                </span>
                {!user && (
                  <button
                    type="button"
                    onClick={() => {
                      setNameDraft(customName);
                      setEditingName(true);
                    }}
                    title={t.bookletEditHolder}
                    aria-label={t.bookletEditHolder}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[#7A746A] transition hover:bg-[#171614]/8 hover:text-[#171614]"
                  >
                    <EditIcon size={12.5} />
                  </button>
                )}
              </div>
            )}

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
              <span className="font-mono-tabular font-semibold tracking-[0.06em] text-[#B63B25]">
                {passportNo}
              </span>
              {user ? (
                <span className="inline-flex items-center gap-1 text-[#1E6044]">
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  <span>{t.syncedCloud}</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={onSignInGoogle}
                  className="inline-flex items-center gap-1 font-medium text-[#53514B] underline decoration-[#171614]/25 underline-offset-2 hover:text-[#171614]"
                >
                  <GoogleMark size={11.5} />
                  <span>{t.signInGoogle}</span>
                </button>
              )}
            </div>
          </div>

          {/* Holder Emblem or Google Photo */}
          {user?.photoUrl ? (
            <img
              src={user.photoUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="h-14 w-14 shrink-0 rounded-md border border-[#171614]/15 object-cover shadow-xs"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md border border-[#171614]/15 bg-[#EFEAE0] text-[#B63B25]">
              <PianoKeysMark size={26} />
            </div>
          )}
        </div>

        {/* 3 Architectural KPI Counters */}
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-md border border-[#171614]/12 bg-[#FCFBF7] py-2.5">
            <div className="font-mono-tabular text-[22px] leading-none font-semibold text-[#171614]">
              {stats.pianos}
            </div>
            <div className="mt-1 text-[10.5px] text-[#7A746A]">{t.statPianos}</div>
          </div>
          <div className="rounded-md border border-[#171614]/12 bg-[#FCFBF7] py-2.5">
            <div className="font-mono-tabular text-[22px] leading-none font-semibold text-[#171614]">
              {stats.cities}
            </div>
            <div className="mt-1 text-[10.5px] text-[#7A746A]">{t.statCities}</div>
          </div>
          <div className="rounded-md border border-[#171614]/12 bg-[#FCFBF7] py-2.5">
            <div className="font-mono-tabular text-[22px] leading-none font-semibold text-[#171614]">
              {stats.countries}
            </div>
            <div className="mt-1 text-[10.5px] text-[#7A746A]">{t.statCountries}</div>
          </div>
        </div>

        {/* Issue / Latest Play Dates */}
        <div className="mt-3.5 grid grid-cols-2 gap-3 border-y border-[#171614]/10 py-2.5 text-[11px]">
          <div>
            <div className="font-mono-tabular text-[9.5px] tracking-[0.08em] text-[#7A746A] uppercase">
              {t.bookletFirstPlay}
            </div>
            <div className="font-mono-tabular mt-0.5 font-medium text-[#171614]">{firstDate}</div>
          </div>
          <div>
            <div className="font-mono-tabular text-[9.5px] tracking-[0.08em] text-[#7A746A] uppercase">
              {t.bookletLatestPlay}
            </div>
            <div className="font-mono-tabular mt-0.5 font-medium text-[#171614]">{latestDate}</div>
          </div>
        </div>

        {/* Visited Region Code Stamps */}
        <div className="mt-3.5">
          <div className="font-mono-tabular text-[9.5px] font-semibold tracking-[0.1em] text-[#7A746A] uppercase">
            {t.bookletVisitedRegions}
          </div>
          {countries.length === 0 ? (
            <p className="mt-1.5 text-[12px] leading-relaxed text-[#7A746A]">
              {t.passportEmptyHint}
            </p>
          ) : (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {countries.slice(0, 12).map((cc) => (
                <span
                  key={cc}
                  className="font-mono-tabular rounded border border-[#244872]/45 bg-[#244872]/[0.06] px-2 py-0.5 text-[11px] font-semibold tracking-[0.08em] text-[#244872]"
                >
                  {cc}
                </span>
              ))}
              {countries.length > 12 && (
                <span className="font-mono-tabular rounded border border-[#171614]/15 px-2 py-0.5 text-[11px] text-[#7A746A]">
                  +{countries.length - 12}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Authentic Machine-Readable Zone (MRZ) */}
      <div className="mt-4 rounded bg-[#171614]/[0.045] px-2.5 py-2">
        <div className="font-mono-tabular overflow-hidden text-[9.5px] leading-[1.45] tracking-[0.06em] whitespace-nowrap text-[#53514B] sm:text-[10px]">
          <div>{mrz1}</div>
          <div>{mrz2}</div>
        </div>
      </div>
    </div>
  );

  const renderStampGridPage = (pageStamps: PassportStampData[], pageNum: string) => (
    <div className="passport-paper flex h-full flex-col justify-between p-5 text-[#171614] sm:p-6">
      <div className="flex flex-1 flex-col">
        {/* Page Running Header */}
        <div className="font-mono-tabular flex items-center justify-between border-b border-[#171614]/12 pb-2 text-[10px] font-semibold tracking-[0.12em] text-[#7A746A] uppercase">
          <span>{t.bookletVisasHeader}</span>
          <span>{pageNum}</span>
        </div>

        {/* 2×3 Passport Stamp Matrix */}
        <div className="mt-4 grid flex-1 grid-cols-2 place-items-center gap-3 sm:gap-3.5">
          {Array.from({ length: 6 }).map((_, idx) => {
            const st = pageStamps[idx];
            return st ? (
              <PassportStamp key={st.checkin.id} stamp={st} onClick={() => handleStampClick(st)} />
            ) : (
              <EmptyStampSlot key={`empty-${pageNum}-${idx}`} label={t.bookletEmptySlot} />
            );
          })}
        </div>
      </div>

      <div className="font-mono-tabular mt-3 flex items-center justify-between text-[9.5px] tracking-[0.08em] text-[#7A746A]/80 uppercase">
        <span>{t.bookletStampTapHint}</span>
        <span>PUBLIC PIANO MAP</span>
      </div>
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.bookletTitle}
      onClick={onClose}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0d0f13]/80 p-3 backdrop-blur-xs sm:p-5"
    >
      {/* Top Minimal Floating Toolbar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="mb-3 flex w-full max-w-[880px] items-center justify-between gap-2 text-[#F7F3E9]"
      >
        <div className="flex items-center gap-2">
          <BookOpenIcon size={16} className="text-[#C9A45C]" />
          <span className="font-editorial text-[15px] font-medium tracking-[-0.01em]">
            {t.bookletTitle}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportPng}
            className="flex h-8 items-center gap-1.5 rounded-md border border-[#F7F3E9]/20 bg-[#F7F3E9]/10 px-2.5 text-[12px] font-medium text-[#F7F3E9] transition hover:bg-[#F7F3E9]/18 disabled:opacity-50"
          >
            <DownloadIcon size={13.5} />
            <span>{exporting ? t.saving : t.bookletExportPng}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeDrawer}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-[#F7F3E9]/20 bg-[#F7F3E9]/10 text-[#F7F3E9] transition hover:bg-[#F7F3E9]/20"
          >
            <CloseIcon size={15} />
          </button>
        </div>
      </div>

      {/* BOOKLET STAGE */}
      <div
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          swipeStartXRef.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (swipeStartXRef.current === null) return;
          const endX = e.changedTouches[0]?.clientX ?? swipeStartXRef.current;
          const dx = endX - swipeStartXRef.current;
          swipeStartXRef.current = null;
          if (Math.abs(dx) < 42) return;
          if (dx < 0) handleNextMobile();
          else handlePrevMobile();
        }}
        className="flex w-full max-w-[880px] flex-col items-center"
      >
        {view === 'cover' ? (
          /* CLOSED TACTILE PASSPORT COVER */
          <button
            type="button"
            onClick={() => setView('open')}
            className="passport-cover group relative flex aspect-[0.72/1] w-full max-w-[356px] flex-col justify-between overflow-hidden rounded-r-2xl rounded-l-md border border-[#C9A45C]/45 p-7 text-left text-[#E8D5A7] shadow-[0_24px_60px_rgba(0,0,0,0.65),inset_12px_0_24px_rgba(0,0,0,0.35)] transition-transform duration-300 hover:-translate-y-0.5 hover:shadow-[0_28px_70px_rgba(0,0,0,0.75)] sm:max-w-[376px] sm:p-8"
          >
            {/* Left Stitched Book Spine Groove */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-3.5 w-px bg-[#C9A45C]/20"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-3.5 bg-gradient-to-r from-black/40 to-transparent"
            />

            {/* Inner Gold Hairline Frame */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-3.5 left-6 rounded-r-xl rounded-l-sm border border-[#C9A45C]/32"
            />

            {/* Top Foil Header */}
            <div className="relative z-10 pl-3 text-center">
              <div className="font-mono-tabular text-[10px] font-semibold tracking-[0.26em] text-[#C9A45C] uppercase">
                PUBLIC PIANO MAP
              </div>
              <div className="mt-1 text-[11px] tracking-[0.14em] text-[#E8D5A7]/70">
                {t.bookletCoverSubtitle}
              </div>
            </div>

            {/* Center Gold Embossed Crest */}
            <div className="relative z-10 flex flex-col items-center pl-3 text-center">
              <div className="flex h-20 w-20 items-center justify-center rounded-full border border-[#C9A45C]/55 bg-[#C9A45C]/[0.07] shadow-[inset_0_0_0_4px_rgba(201,164,92,0.12)]">
                <PianoKeysMark size={38} className="text-[#DEC07D]" />
              </div>

              <h2 className="font-editorial mt-5 text-[25px] leading-tight font-medium tracking-[0.04em] text-[#F1DFB4]">
                PASSPORT
              </h2>
              <div className="font-mono-tabular mt-1.5 text-[11px] tracking-[0.16em] text-[#C9A45C]/90 uppercase">
                {passportNo}
              </div>

              <div className="mt-4 inline-flex items-center gap-3 rounded-full border border-[#C9A45C]/30 bg-black/20 px-3.5 py-1 text-[11px] text-[#E8D5A7]">
                <span className="font-mono-tabular">
                  {stats.pianos} {t.statPianos}
                </span>
                <span className="text-[#C9A45C]/50">·</span>
                <span className="font-mono-tabular">
                  {stats.countries} {t.statCountries}
                </span>
              </div>
            </div>

            {/* Bottom Holder & Open Prompt */}
            <div className="relative z-10 pl-3 text-center">
              <div className="truncate text-[12px] font-medium tracking-[0.06em] text-[#F1DFB4]/90">
                {holderName}
              </div>
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#C9A45C] px-4 py-1.5 text-[12px] font-semibold text-[#181E29] transition group-hover:bg-[#DEC07D]">
                <span>{t.bookletOpenAction}</span>
                <span aria-hidden="true">→</span>
              </div>
            </div>
          </button>
        ) : (
          /* OPENED ARCHIVAL BOOKLET SPREAD */
          <>
            {/* DESKTOP 2-PAGE SPREAD (md+) */}
            <div className="relative hidden w-full overflow-hidden rounded-xl border border-[#C9A45C]/40 bg-[#141923] p-2 shadow-[0_26px_70px_rgba(0,0,0,0.68)] md:block">
              <div className="relative grid aspect-[1.48/1] w-full grid-cols-2 overflow-hidden rounded-lg bg-[#F7F3E9] shadow-[inset_0_0_0_1px_rgba(23,22,20,0.12)]">
                {/* Left Page */}
                <div className="min-h-0 overflow-hidden">
                  {desktopSpread === 0
                    ? renderHolderPage('01')
                    : renderStampGridPage(
                        desktopLeftStamps,
                        String(desktopSpread * 2 + 1).padStart(2, '0')
                      )}
                </div>

                {/* Right Page */}
                <div className="min-h-0 overflow-hidden">
                  {renderStampGridPage(
                    desktopRightStamps,
                    String(desktopSpread * 2 + 2).padStart(2, '0')
                  )}
                </div>

                {/* Realistic Center Book Spine Fold Gutter */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-1/2 z-20 w-12 -translate-x-1/2 bg-gradient-to-r from-transparent via-[#171614]/18 to-transparent"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-1/2 z-20 w-px -translate-x-1/2 bg-[#171614]/22"
                />
              </div>
            </div>

            {/* MOBILE SINGLE-PAGE BOOKLET (<md) */}
            <div className="relative w-full max-w-[400px] overflow-hidden rounded-xl border border-[#C9A45C]/40 bg-[#141923] p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.65)] md:hidden">
              <div className="min-h-[480px] max-h-[72dvh] overflow-y-auto rounded-lg bg-[#F7F3E9]">
                {mobilePage === 0
                  ? renderHolderPage('01')
                  : renderStampGridPage(mobileStamps, String(mobilePage + 1).padStart(2, '0'))}
              </div>
            </div>
          </>
        )}

        {/* Bottom Page-Flip Controls */}
        <div className="mt-3.5 flex items-center justify-center gap-2 text-[12px] text-[#F7F3E9]">
          {/* Desktop Controls */}
          <div className="hidden items-center gap-2 md:flex">
            <button
              type="button"
              disabled={view === 'cover'}
              onClick={handlePrevDesktop}
              className="rounded-md border border-[#F7F3E9]/20 bg-[#F7F3E9]/10 px-3 py-1.5 font-medium transition hover:bg-[#F7F3E9]/18 disabled:opacity-35"
            >
              ‹ {view === 'open' && desktopSpread === 0 ? t.bookletCoverLabel : t.bookletPrevPage}
            </button>

            <span className="font-mono-tabular min-w-[110px] text-center text-[11.5px] text-[#E8D5A7]">
              {view === 'cover'
                ? t.bookletCoverLabel
                : `${String(desktopSpread * 2 + 1).padStart(2, '0')}–${String(desktopSpread * 2 + 2).padStart(2, '0')} / ${String(totalDesktopSpreads * 2).padStart(2, '0')}`}
            </span>

            <button
              type="button"
              disabled={view === 'open' && desktopSpread >= totalDesktopSpreads - 1}
              onClick={handleNextDesktop}
              className="rounded-md border border-[#F7F3E9]/20 bg-[#F7F3E9]/10 px-3 py-1.5 font-medium transition hover:bg-[#F7F3E9]/18 disabled:opacity-35"
            >
              {view === 'cover' ? t.bookletOpenAction : t.bookletNextPage} ›
            </button>
          </div>

          {/* Mobile Controls */}
          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              disabled={view === 'cover'}
              onClick={handlePrevMobile}
              className="rounded-md border border-[#F7F3E9]/20 bg-[#F7F3E9]/10 px-3 py-1.5 font-medium transition hover:bg-[#F7F3E9]/18 disabled:opacity-35"
            >
              ‹ {view === 'open' && mobilePage === 0 ? t.bookletCoverLabel : t.bookletPrevPage}
            </button>

            <span className="font-mono-tabular min-w-[84px] text-center text-[11.5px] text-[#E8D5A7]">
              {view === 'cover'
                ? t.bookletCoverLabel
                : `${String(mobilePage + 1).padStart(2, '0')} / ${String(totalMobilePages).padStart(2, '0')}`}
            </span>

            <button
              type="button"
              disabled={view === 'open' && mobilePage >= totalMobilePages - 1}
              onClick={handleNextMobile}
              className="rounded-md border border-[#F7F3E9]/20 bg-[#F7F3E9]/10 px-3 py-1.5 font-medium transition hover:bg-[#F7F3E9]/18 disabled:opacity-35"
            >
              {view === 'cover' ? t.bookletOpenAction : t.bookletNextPage} ›
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

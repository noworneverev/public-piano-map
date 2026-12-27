import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { CloseIcon, DownloadIcon, EditIcon, GoogleMark, PianoKeysMark } from './Icons';
import { PassportInkFilterDefs, PassportStamp } from './PassportStamp';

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

type BookPhase = 'cover' | 'opening' | 'open' | 'closing';

interface LeafTurn {
  dir: 'next' | 'prev';
  from: number;
  to: number;
}

/** Authentic engraved musical-stave + compass-ring security watermark printed faintly into each visa page */
function VisaPageWatermark({ pageNum }: { pageNum: string }) {
  return (
    <svg
      viewBox="0 0 400 520"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full text-[#6E624E]"
    >
      {/* Subtle double engraved security hairline border */}
      <rect x="20" y="54" width="360" height="426" stroke="currentColor" strokeWidth="0.6" opacity="0.22" />
      <rect x="24" y="58" width="352" height="418" stroke="currentColor" strokeWidth="0.4" opacity="0.14" />

      {/* Delicate corner registration L-ticks */}
      <path
        d="M28 70V62H36M372 70V62H364M28 464V472H36M372 464V472H364"
        stroke="currentColor"
        strokeWidth="0.8"
        opacity="0.28"
      />

      {/* Whisper-faint 5-line musical staff across center */}
      {[232, 244, 256, 268, 280].map((y) => (
        <line
          key={y}
          x1="36"
          y1={y}
          x2="364"
          y2={y}
          stroke="currentColor"
          strokeWidth="0.65"
          opacity="0.11"
        />
      ))}

      {/* Concentric engraved compass / soundboard rosette watermark */}
      <circle cx="200" cy="256" r="88" stroke="currentColor" strokeWidth="0.65" opacity="0.09" />
      <circle
        cx="200"
        cy="256"
        r="74"
        stroke="currentColor"
        strokeWidth="0.55"
        strokeDasharray="2 4"
        opacity="0.11"
      />
      <circle cx="200" cy="256" r="112" stroke="currentColor" strokeWidth="0.45" opacity="0.06" />
      <path
        d="M200 156V176M200 336V356M100 256H120M280 256H300"
        stroke="currentColor"
        strokeWidth="0.6"
        opacity="0.09"
      />

      {/* Ghosted engraved page number */}
      <text
        x="200"
        y="265"
        textAnchor="middle"
        fill="currentColor"
        opacity="0.055"
        style={{ fontFamily: 'var(--font-serif)', fontSize: '42px', letterSpacing: '0.08em' }}
      >
        {pageNum}
      </text>
    </svg>
  );
}

/** Minimalist engraved world footprint map inside Bio Page 01 plotting real played piano coordinates */
function WorldFootprintMap({ points }: { points: Array<{ id: string; lat: number; lng: number }> }) {
  return (
    <svg
      viewBox="0 0 360 148"
      fill="none"
      aria-hidden="true"
      className="mt-1.5 h-[74px] w-full rounded-xs border border-[#6E624E]/15 bg-[#EFE9DA]/60"
    >
      {/* Subtle cartographic latitude/longitude graticule */}
      <line x1="0" y1="80" x2="360" y2="80" stroke="#6E624E" strokeWidth="0.4" strokeDasharray="2 3" opacity="0.3" />
      <line x1="180" y1="0" x2="180" y2="148" stroke="#6E624E" strokeWidth="0.4" strokeDasharray="2 3" opacity="0.22" />

      {/* Restrained stylized continent silhouettes (equirectangular x=lng+180, y=80-lat*0.82) */}
      <g fill="#6E624E" opacity="0.16">
        {/* North America */}
        <path d="M18 28 L55 18 L112 22 L126 42 L110 56 L98 66 L82 68 L74 76 L62 62 L44 50 L28 42 Z" />
        {/* South America */}
        <path d="M100 78 L124 84 L144 98 L136 122 L120 142 L112 138 L108 112 L98 92 Z" />
        {/* Europe */}
        <path d="M168 38 L178 24 L208 20 L224 30 L218 45 L196 48 L174 47 Z" />
        {/* Africa */}
        <path d="M166 54 L196 52 L222 66 L228 84 L214 114 L198 122 L188 106 L180 86 L164 72 Z" />
        {/* Asia */}
        <path d="M218 22 L286 18 L342 26 L332 48 L314 58 L296 72 L274 76 L254 68 L234 62 L218 48 Z" />
        {/* Japan / Taiwan archipelagos */}
        <circle cx="318" cy="50" r="2.2" />
        <circle cx="301" cy="60" r="1.4" />
        {/* Oceania / Australia */}
        <path d="M294 96 L326 94 L334 112 L318 120 L294 114 Z" />
        <circle cx="348" cy="118" r="2" />
      </g>

      {/* Played piano pinpoint dots */}
      {points.map((pt) => {
        const x = Math.max(4, Math.min(356, pt.lng + 180));
        const y = Math.max(6, Math.min(142, 80 - pt.lat * 0.82));
        return (
          <g key={pt.id}>
            <circle cx={x} cy={y} r="4.5" fill="#B63B25" opacity="0.22" />
            <circle cx={x} cy={y} r="2.1" fill="#B63B25" />
          </g>
        );
      })}
    </svg>
  );
}

/** Minimalist international passport emblem line-mark (classic travel document iconography) */
function PassportChipMark() {
  return (
    <svg width="26" height="16" viewBox="0 0 26 16" fill="none" aria-hidden="true">
      <rect x="0.75" y="0.75" width="24.5" height="14.5" rx="1.5" stroke="currentColor" strokeWidth="1.1" />
      <line x1="1" y1="8" x2="8.8" y2="8" stroke="currentColor" strokeWidth="1.1" />
      <line x1="17.2" y1="8" x2="25" y2="8" stroke="currentColor" strokeWidth="1.1" />
      <circle cx="13" cy="8" r="3.6" stroke="currentColor" strokeWidth="1.1" />
    </svg>
  );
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
  const [phase, setPhase] = useState<BookPhase>('cover');
  const [desktopSpread, setDesktopSpread] = useState(0);
  const [leafTurn, setLeafTurn] = useState<LeafTurn | null>(null);

  const [mobilePage, setMobilePage] = useState(0); // 0 = Bio, 1+ = Visa pages
  const [mobileAnim, setMobileAnim] = useState<'next' | 'prev' | null>(null);
  const [mobileFlipKey, setMobileFlipKey] = useState(0);

  const [customName, setCustomName] = useState(() => getCustomHolderName());
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [exporting, setExporting] = useState(false);

  const swipeStartXRef = useRef<number | null>(null);
  const animTimerRef = useRef<number | null>(null);

  const stamps = useMemo(() => buildPassportStamps(checkins, pianoById), [checkins, pianoById]);

  const { stats, countries, mapPoints, firstDate, latestDate } = useMemo(() => {
    const pianoIds = new Set<string>();
    const citySet = new Set<string>();
    const countrySet = new Set<string>();
    const pts: Array<{ id: string; lat: number; lng: number }> = [];
    for (const c of checkins) {
      const firstForPiano = !pianoIds.has(c.pianoId);
      pianoIds.add(c.pianoId);
      const p = pianoById.get(c.pianoId);
      if (p) {
        if (firstForPiano) pts.push({ id: p.id, lat: p.lat, lng: p.lng });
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
      mapPoints: pts,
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

  // Real physical passport always has at least 3 spreads (Pages 01–06) to flip through immediately
  const totalDesktopSpreads = Math.max(
    3,
    stamps.length <= 6 ? 3 : 1 + Math.ceil((stamps.length - 6) / 12)
  );
  const totalMobilePages = Math.max(4, 1 + Math.ceil(stamps.length / 6));

  const clearAnimTimer = useCallback(() => {
    if (animTimerRef.current !== null) {
      window.clearTimeout(animTimerRef.current);
      animTimerRef.current = null;
    }
  }, []);

  // Reset cleanly on open
  useEffect(() => {
    if (open) {
      clearAnimTimer();
      setPhase('cover');
      setDesktopSpread(0);
      setLeafTurn(null);
      setMobilePage(0);
      setMobileAnim(null);
      setEditingName(false);
    }
    return clearAnimTimer;
  }, [open, clearAnimTimer]);

  const finishCoverOpen = useCallback(() => {
    clearAnimTimer();
    setPhase((curr) => (curr === 'opening' ? 'open' : curr));
  }, [clearAnimTimer]);

  const finishCoverClose = useCallback(() => {
    clearAnimTimer();
    setPhase((curr) => {
      if (curr !== 'closing') return curr;
      setDesktopSpread(0);
      setMobilePage(0);
      return 'cover';
    });
  }, [clearAnimTimer]);

  const finishLeafTurn = useCallback(
    (targetSpread: number) => {
      clearAnimTimer();
      setDesktopSpread(targetSpread);
      setLeafTurn(null);
    },
    [clearAnimTimer]
  );

  const openCover = useCallback(() => {
    if (phase !== 'cover') return;
    clearAnimTimer();
    setPhase('opening');
    setMobilePage(0);
    setMobileAnim('next');
    setMobileFlipKey((k) => k + 1);
    animTimerRef.current = window.setTimeout(finishCoverOpen, 950);
  }, [phase, clearAnimTimer, finishCoverOpen]);

  const closeToCover = useCallback(() => {
    if (phase !== 'open' || leafTurn) return;
    clearAnimTimer();
    setPhase('closing');
    animTimerRef.current = window.setTimeout(finishCoverClose, 950);
  }, [phase, leafTurn, clearAnimTimer, finishCoverClose]);

  const turnDesktopNext = useCallback(() => {
    if (phase === 'cover') {
      openCover();
      return;
    }
    if (phase !== 'open' || leafTurn || desktopSpread >= totalDesktopSpreads - 1) return;
    const to = desktopSpread + 1;
    clearAnimTimer();
    setLeafTurn({ dir: 'next', from: desktopSpread, to });
    animTimerRef.current = window.setTimeout(() => finishLeafTurn(to), 900);
  }, [phase, leafTurn, desktopSpread, totalDesktopSpreads, openCover, clearAnimTimer, finishLeafTurn]);

  const turnDesktopPrev = useCallback(() => {
    if (phase !== 'open' || leafTurn) return;
    if (desktopSpread === 0) {
      closeToCover();
      return;
    }
    const to = desktopSpread - 1;
    clearAnimTimer();
    setLeafTurn({ dir: 'prev', from: desktopSpread, to });
    animTimerRef.current = window.setTimeout(() => finishLeafTurn(to), 900);
  }, [phase, leafTurn, desktopSpread, closeToCover, clearAnimTimer, finishLeafTurn]);

  const turnMobileNext = useCallback(() => {
    if (phase === 'cover') {
      setPhase('open');
      setMobilePage(0);
      setMobileAnim('next');
      setMobileFlipKey((k) => k + 1);
      return;
    }
    if (mobilePage >= totalMobilePages - 1) return;
    setMobilePage((p) => p + 1);
    setMobileAnim('next');
    setMobileFlipKey((k) => k + 1);
  }, [phase, mobilePage, totalMobilePages]);

  const turnMobilePrev = useCallback(() => {
    if (phase !== 'open') return;
    if (mobilePage === 0) {
      setPhase('cover');
      return;
    }
    setMobilePage((p) => p - 1);
    setMobileAnim('prev');
    setMobileFlipKey((k) => k + 1);
  }, [phase, mobilePage]);

  // Keyboard navigation: Escape closes, Left/Right flips pages
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const isMobile = window.innerWidth < 768;

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (isMobile) turnMobileNext();
        else turnDesktopNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (isMobile) turnMobilePrev();
        else turnDesktopPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, turnDesktopNext, turnDesktopPrev, turnMobileNext, turnMobilePrev]);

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
      onToast(t.exportFailed);
    } finally {
      setExporting(false);
    }
  };

  const handleStampClick = (stamp: PassportStampData) => {
    if (!stamp.piano) return;
    onClose();
    onSelectPiano(stamp.piano);
  };

  const getStampsForSpreadSide = (spreadIdx: number, side: 'left' | 'right'): PassportStampData[] => {
    if (spreadIdx === 0) {
      return side === 'right' ? stamps.slice(0, 6) : [];
    }
    const base = 6 + (spreadIdx - 1) * 12;
    return side === 'left' ? stamps.slice(base, base + 6) : stamps.slice(base + 6, base + 12);
  };

  /* Authentic Hardcover Buckram Cover Face (Zero SaaS pills or buttons!) */
  const renderCoverFace = (interactive = false) => (
    <div
      className={`passport-cover relative flex h-full w-full flex-col justify-between overflow-hidden rounded-r-[14px] rounded-l-[4px] p-7 text-[#E8D5A7] select-none sm:p-8 ${
        interactive ? 'cursor-pointer' : ''
      }`}
    >
      {/* Left Stitched Binding Hinge Groove */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-3.5 w-px bg-[#D5B56E]/22"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-4 w-px bg-black/35"
      />

      {/* Subtle Debossed Gold Hairline Frame */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-3.5 left-6 rounded-r-[10px] rounded-l-[2px] border border-[#D5B56E]/28"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[18px] left-[28px] rounded-r-[8px] rounded-l-[1px] border border-[#D5B56E]/14"
      />

      {/* Top Foil Typography */}
      <div className="relative z-10 pl-2.5 text-center">
        <div className="font-mono-tabular text-[9.5px] font-semibold tracking-[0.28em] text-[#D5B56E]/90 uppercase">
          PUBLIC PIANO ATLAS
        </div>
        <div className="mt-1.5 text-[11px] tracking-[0.2em] text-[#E6D3A3]/70">
          {t.bookletCoverSubtitle}
        </div>
      </div>

      {/* Center Foil-Stamped Emblem & Classic Serif Title */}
      <div className="relative z-10 flex flex-col items-center pl-2.5 text-center">
        <div className="relative flex h-24 w-24 items-center justify-center">
          {/* Fine Compass / Rosette Outer Ring */}
          <svg
            viewBox="0 0 100 100"
            fill="none"
            aria-hidden="true"
            className="absolute inset-0 h-full w-full text-[#D5B56E]"
          >
            <circle cx="50" cy="50" r="46" stroke="currentColor" strokeWidth="0.9" opacity="0.65" />
            <circle
              cx="50"
              cy="50"
              r="41"
              stroke="currentColor"
              strokeWidth="0.6"
              strokeDasharray="1.5 2.5"
              opacity="0.55"
            />
            <path
              d="M50 2V9M50 91V98M2 50H9M91 50H98"
              stroke="currentColor"
              strokeWidth="0.9"
              opacity="0.7"
            />
          </svg>
          <PianoKeysMark size={38} className="text-[#E6CF94]" />
        </div>

        <h2 className="font-editorial passport-foil-text mt-5 text-[27px] leading-none font-medium tracking-[0.14em]">
          PASSPORT
        </h2>
        <div className="font-mono-tabular mt-2.5 text-[10px] tracking-[0.22em] text-[#D5B56E]/75 uppercase">
          {passportNo}
        </div>
      </div>

      {/* Bottom Classic Passport Chip Icon & Subtle Holder Inscription */}
      <div className="relative z-10 flex flex-col items-center gap-3 pl-2.5 text-center">
        <div className="max-w-full truncate text-[11px] tracking-[0.14em] text-[#E6D3A3]/65 uppercase">
          {holderName}
        </div>
        <div className="text-[#D5B56E]/70">
          <PassportChipMark />
        </div>
      </div>
    </div>
  );

  /* Page 01: Authentic Japanese / Swiss Editorial Passport Bio Page (Zero SaaS Cards!) */
  const renderBioPage = (pageNum: string) => (
    <div className="passport-paper relative flex h-full min-h-full w-full flex-1 flex-col justify-between overflow-hidden text-[#1C1915]">
      <div className="flex flex-1 flex-col px-5 pt-4 pb-3 sm:px-6 sm:pt-5">
        {/* Official Running Header */}
        <div className="font-mono-tabular flex items-center justify-between border-b border-[#6E624E]/22 pb-1.5 text-[9.5px] font-semibold tracking-[0.14em] text-[#786F5F] uppercase">
          <span>PUBLIC PIANO PASSPORT · P&lt;PPM</span>
          <span>{pageNum}</span>
        </div>

        {/* Two-Column Passport Bio Layout: Portrait Frame + Hairline Fields */}
        <div className="mt-4 flex items-start gap-4">
          {/* Portrait / Crest Frame with Overlapping Security Seal */}
          <div className="relative shrink-0">
            <div className="relative flex h-[92px] w-[74px] items-center justify-center overflow-hidden border border-[#6E624E]/30 bg-[#EAE3D2]">
              {user?.photoUrl ? (
                <img
                  src={user.photoUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover contrast-[1.03] saturate-[0.88]"
                />
              ) : (
                <PianoKeysMark size={28} className="text-[#8B3826]/75" />
              )}
            </div>
            {/* Authentic overlapping passport seal ring */}
            <svg
              viewBox="0 0 40 40"
              fill="none"
              aria-hidden="true"
              className="pointer-events-none absolute -right-2.5 -bottom-2.5 h-9 w-9 text-[#244872]/55"
            >
              <circle cx="20" cy="20" r="16" stroke="currentColor" strokeWidth="1" />
              <circle
                cx="20"
                cy="20"
                r="12"
                stroke="currentColor"
                strokeWidth="0.7"
                strokeDasharray="2 2"
              />
              <text
                x="20"
                y="22.5"
                textAnchor="middle"
                fill="currentColor"
                style={{ fontFamily: 'var(--font-mono)', fontSize: '7px', fontWeight: 700 }}
              >
                PPM
              </text>
            </svg>
          </div>

          {/* Crisp Hairline Bio Data Column */}
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="border-b border-[#6E624E]/16 pb-2">
              <div className="font-mono-tabular text-[8.5px] font-semibold tracking-[0.12em] text-[#837968] uppercase">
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
                    className="w-full border-b border-[#1C1915]/50 bg-transparent py-0.5 text-[16px] text-[#1C1915] focus:outline-none md:text-[13.5px]"
                  />
                  <button
                    type="submit"
                    className="shrink-0 rounded-xs bg-[#1C1915] px-2 py-0.5 text-[11px] font-medium text-[#F4EFE2]"
                  >
                    {t.saveChanges}
                  </button>
                </form>
              ) : (
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span className="font-editorial truncate text-[20px] leading-tight font-semibold text-[#1C1915]">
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
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[#837968] transition hover:bg-[#1C1915]/8 hover:text-[#1C1915]"
                    >
                      <EditIcon size={12} />
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="font-mono-tabular text-[8.5px] font-semibold tracking-[0.1em] text-[#837968] uppercase">
                  PASSPORT NO.
                </div>
                <div className="passport-accent-no font-mono-tabular mt-0.5 text-[12px] font-semibold tracking-[0.06em]">
                  {passportNo}
                </div>
              </div>
              <div>
                <div className="font-mono-tabular text-[8.5px] font-semibold tracking-[0.1em] text-[#837968] uppercase">
                  STATUS
                </div>
                <div className="mt-0.5 text-[11px]">
                  {user ? (
                    <span className="inline-flex items-center gap-1 font-medium text-[#1E6044]">
                      <span className="h-1.5 w-1.5 rounded-full bg-current" />
                      <span className="truncate">{t.syncedCloud}</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={onSignInGoogle}
                      className="inline-flex items-center gap-1 font-medium text-[#534B3F] underline decoration-[#6E624E]/35 underline-offset-2 hover:text-[#1C1915]"
                    >
                      <GoogleMark size={11} />
                      <span className="truncate">{t.signInGoogle}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Hairline Typographic Record Ledger (Zero rounded SaaS metric boxes!) */}
        <div className="mt-4 grid grid-cols-3 divide-x divide-[#6E624E]/20 border-y border-[#6E624E]/22 py-2.5">
          <div className="pr-2">
            <div className="font-mono-tabular text-[8.5px] tracking-[0.1em] text-[#837968] uppercase">
              {t.statPianos}
            </div>
            <div className="font-mono-tabular mt-0.5 text-[22px] leading-none font-semibold text-[#1C1915]">
              {String(stats.pianos).padStart(2, '0')}
            </div>
          </div>
          <div className="px-3">
            <div className="font-mono-tabular text-[8.5px] tracking-[0.1em] text-[#837968] uppercase">
              {t.statCities}
            </div>
            <div className="font-mono-tabular mt-0.5 text-[22px] leading-none font-semibold text-[#1C1915]">
              {String(stats.cities).padStart(2, '0')}
            </div>
          </div>
          <div className="pl-3">
            <div className="font-mono-tabular text-[8.5px] tracking-[0.1em] text-[#837968] uppercase">
              {t.statCountries}
            </div>
            <div className="font-mono-tabular mt-0.5 text-[22px] leading-none font-semibold text-[#1C1915]">
              {String(stats.countries).padStart(2, '0')}
            </div>
          </div>
        </div>

        {/* Dates & Visited Country Codes */}
        <div className="mt-3 grid grid-cols-2 gap-3 border-b border-[#6E624E]/16 pb-2.5">
          <div>
            <div className="font-mono-tabular text-[8.5px] tracking-[0.1em] text-[#837968] uppercase">
              {t.bookletFirstPlay}
            </div>
            <div className="font-mono-tabular mt-0.5 text-[11.5px] font-medium text-[#1C1915]">
              {firstDate}
            </div>
          </div>
          <div>
            <div className="font-mono-tabular text-[8.5px] tracking-[0.1em] text-[#837968] uppercase">
              {t.bookletLatestPlay}
            </div>
            <div className="font-mono-tabular mt-0.5 text-[11.5px] font-medium text-[#1C1915]">
              {latestDate}
            </div>
          </div>
        </div>

        <div className="mt-2.5 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-tabular text-[8.5px] font-semibold tracking-[0.12em] text-[#837968] uppercase">
              {t.bookletVisitedRegions}
            </span>
            {countries.length > 0 && (
              <div className="flex flex-wrap justify-end gap-1">
                {countries.slice(0, 6).map((cc) => (
                  <span
                    key={cc}
                    className="font-mono-tabular rounded-xs border border-[#244872]/40 px-1 py-0.2 text-[9px] font-semibold tracking-[0.06em] text-[#244872]"
                  >
                    {cc}
                  </span>
                ))}
                {countries.length > 6 && (
                  <span className="font-mono-tabular text-[9px] text-[#786F5F]">
                    +{countries.length - 6}
                  </span>
                )}
              </div>
            )}
          </div>
          <WorldFootprintMap points={mapPoints} />
        </div>
      </div>

      {/* Authentic ICAO-Style Machine-Readable Zone Strip on Ivory Stock */}
      <div className="border-t border-dashed border-[#6E624E]/24 bg-[#FAF7EF] px-5 py-2.5 sm:px-6">
        <div className="font-mono-tabular overflow-hidden text-[9px] leading-[1.5] tracking-[0.06em] whitespace-nowrap text-[#3A352E] sm:text-[9.5px]">
          <div>{mrz1}</div>
          <div>{mrz2}</div>
        </div>
      </div>
    </div>
  );

  /* Page 02+: Clean Open Engraved Visa Page (Zero clunky dashed SaaS empty cards!) */
  const renderVisaPage = (pageStamps: PassportStampData[], pageNum: string, isFirstVisaPage: boolean) => (
    <div className="passport-paper relative flex h-full min-h-full w-full flex-1 flex-col justify-between overflow-hidden px-5 py-4 text-[#1C1915] sm:px-6 sm:py-5">
      <VisaPageWatermark pageNum={pageNum} />

      <div className="relative z-10 flex flex-1 flex-col">
        {/* Engraved Header */}
        <div className="font-mono-tabular flex items-center justify-between pb-1.5 text-[9.5px] font-semibold tracking-[0.14em] text-[#786F5F] uppercase">
          <span>{t.bookletVisasHeader}</span>
          <span>{pageNum}</span>
        </div>

        {/* Open Breathable Visa Space */}
        {pageStamps.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            {isFirstVisaPage && (
              <p className="font-editorial max-w-[260px] text-balance text-[13px] leading-relaxed italic text-[#5F5648]/90">
                {t.passportEmptyHint}
              </p>
            )}
          </div>
        ) : (
          <div className="mt-4 grid flex-1 grid-cols-2 grid-rows-3 place-items-center gap-2.5 px-1 sm:gap-3">
            {pageStamps.map((st) => (
              <PassportStamp key={st.checkin.id} stamp={st} onClick={() => handleStampClick(st)} />
            ))}
          </div>
        )}
      </div>

      <div className="font-mono-tabular relative z-10 mt-2 flex items-center justify-between text-[8.5px] tracking-[0.12em] text-[#837968]/75 uppercase">
        <span>{pageStamps.length > 0 ? t.bookletStampTapHint : 'PUBLIC PIANO ATLAS'}</span>
        <span>PAGE {pageNum}</span>
      </div>
    </div>
  );

  const renderSpreadPage = (spreadIdx: number, side: 'left' | 'right') => {
    const pageNum = String(spreadIdx * 2 + (side === 'left' ? 1 : 2)).padStart(2, '0');
    if (spreadIdx === 0 && side === 'left') {
      return renderBioPage(pageNum);
    }
    const pageStamps = getStampsForSpreadSide(spreadIdx, side);
    return renderVisaPage(pageStamps, pageNum, spreadIdx === 0 && side === 'right');
  };

  // Determine visible base pages for desktop during 3D leaf turning
  const baseLeftSpread = leafTurn
    ? leafTurn.dir === 'next'
      ? leafTurn.from
      : leafTurn.to
    : desktopSpread;
  const baseRightSpread = leafTurn
    ? leafTurn.dir === 'next'
      ? leafTurn.to
      : leafTurn.from
    : desktopSpread;

  const currentShownSpread = leafTurn ? leafTurn.to : desktopSpread;
  const canTurnDesktopNext = phase === 'cover' || (phase === 'open' && desktopSpread < totalDesktopSpreads - 1);
  const canTurnDesktopPrev = phase === 'open';

  const mobileStamps =
    mobilePage === 0 ? [] : stamps.slice((mobilePage - 1) * 6, mobilePage * 6);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.bookletTitle}
      onClick={onClose}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0c0e12]/84 p-3 backdrop-blur-xs sm:p-5"
    >
      <PassportInkFilterDefs />

      {/* Ultra-Restrained Desk Top Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="mb-3 flex w-full max-w-[880px] items-center justify-between gap-2 text-[#E8E2D5]"
      >
        <div className="font-mono-tabular text-[11.5px] font-medium tracking-[0.14em] text-[#F5F1E6]/95 uppercase">
          {t.bookletTitle}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportPng}
            className="flex h-8 items-center gap-1.5 rounded border border-[#E8E2D5]/18 bg-[#E8E2D5]/8 px-2.5 text-[11.5px] font-medium text-[#E8E2D5] transition hover:bg-[#E8E2D5]/16 disabled:opacity-50"
          >
            <DownloadIcon size={13} />
            <span>{exporting ? t.saving : t.bookletExportPng}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeDrawer}
            className="flex h-8 w-8 items-center justify-center rounded border border-[#E8E2D5]/18 bg-[#E8E2D5]/8 text-[#E8E2D5] transition hover:bg-[#E8E2D5]/18"
          >
            <CloseIcon size={14.5} />
          </button>
        </div>
      </div>

      {/* PHYSICAL 3D BOOK STAGE */}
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
          if (Math.abs(dx) < 40) return;
          if (dx < 0) turnMobileNext();
          else turnMobilePrev();
        }}
        className="passport-stage flex w-full max-w-[880px] flex-col items-center"
      >
        {/* ================= DESKTOP TRUE 3D BOOK (md+) ================= */}
        <div className="hidden w-full justify-center md:flex">
          <div
            style={{
              transform:
                phase === 'cover' || phase === 'closing' ? 'translateX(-25%)' : 'translateX(0%)',
              transition: 'transform 600ms cubic-bezier(0.32, 0.06, 0.22, 1)',
            }}
            className="relative aspect-[1.46/1] w-full max-w-[860px]"
          >
            {/* CLOSED COVER RESTING STATE */}
            {phase === 'cover' && (
              <div className="absolute inset-y-0 left-1/2 w-1/2">
                {/* Realistic Layered Paper Block Peeking Along Right Edge */}
                <div
                  aria-hidden="true"
                  className="passport-closed-pages absolute inset-y-[7px] -right-[7px] w-[10px] rounded-r-[4px]"
                />
                {/* Interactive Hinged Front Cover (gently lifts -9deg on hover!) */}
                <button
                  type="button"
                  onClick={openCover}
                  aria-label={t.bookletOpenAction}
                  className="passport-cover-hinge block h-full w-full text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D5B56E]"
                >
                  {renderCoverFace(true)}
                </button>
              </div>
            )}

            {/* OPENING / OPEN / CLOSING 2-PAGE SPREAD + 3D TURNING LEAVES */}
            {phase !== 'cover' && (
              <div className="relative h-full w-full">
                <div className="relative grid h-full w-full grid-cols-2">
                  {/* LEFT HARDCOVER + STATIC PAGE (hidden while 3D cover leaf itself occupies the swing) */}
                  <div
                    className={`passport-board relative h-full rounded-l-[14px] py-[7px] pl-[7px] shadow-[0_28px_64px_-12px_rgba(0,0,0,0.72)] ${
                      phase === 'opening' || phase === 'closing' ? 'opacity-0' : 'opacity-100'
                    }`}
                  >
                    <div className="passport-page-stack-left relative h-full w-full overflow-hidden rounded-l-[8px] bg-[#F4EFE2]">
                      {renderSpreadPage(baseLeftSpread, 'left')}
                      <div
                        aria-hidden="true"
                        className="passport-spine-left pointer-events-none absolute inset-y-0 right-0 z-20 w-10"
                      />
                      {phase === 'open' && !leafTurn && (
                        <button
                          type="button"
                          onClick={turnDesktopPrev}
                          title={desktopSpread === 0 ? t.bookletCoverLabel : t.bookletPrevPage}
                          aria-label={desktopSpread === 0 ? t.bookletCoverLabel : t.bookletPrevPage}
                          className="group absolute inset-y-0 left-0 z-30 w-12 cursor-pointer focus:outline-none"
                        >
                          <span className="font-mono-tabular absolute bottom-3 left-3 flex h-7 w-7 items-center justify-center rounded-full bg-[#1C1915]/0 text-[13px] text-[#786F5F]/0 transition group-hover:bg-[#1C1915]/8 group-hover:text-[#1C1915]">
                            ‹
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* RIGHT HARDCOVER + STATIC PAGE */}
                  <div className="passport-board relative h-full rounded-r-[14px] py-[7px] pr-[7px] shadow-[0_28px_64px_-12px_rgba(0,0,0,0.72)]">
                    <div className="passport-page-stack-right relative h-full w-full overflow-hidden rounded-r-[8px] bg-[#F4EFE2]">
                      {renderSpreadPage(baseRightSpread, 'right')}
                      <div
                        aria-hidden="true"
                        className="passport-spine-right pointer-events-none absolute inset-y-0 left-0 z-20 w-10"
                      />
                      {phase === 'open' && !leafTurn && desktopSpread < totalDesktopSpreads - 1 && (
                        <button
                          type="button"
                          onClick={turnDesktopNext}
                          title={t.bookletNextPage}
                          aria-label={t.bookletNextPage}
                          className="group absolute inset-y-0 right-0 z-30 w-12 cursor-pointer focus:outline-none"
                        >
                          <span className="font-mono-tabular absolute right-3 bottom-3 flex h-7 w-7 items-center justify-center rounded-full bg-[#1C1915]/0 text-[13px] text-[#786F5F]/0 transition group-hover:bg-[#1C1915]/8 group-hover:text-[#1C1915]">
                            ›
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Subtle Center Stitched Fold Crease (visible when open) */}
                  {phase === 'open' && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-[7px] left-1/2 z-20 w-px -translate-x-1/2 bg-[#231C12]/25"
                    />
                  )}

                  {/* Dynamic Cast Shadow During 3D Leaf Turn */}
                  {leafTurn && (
                    <div
                      aria-hidden="true"
                      className="animate-leaf-shadow pointer-events-none absolute inset-[7px] z-30 rounded-[8px] bg-gradient-to-r from-[#17120a]/28 via-[#17120a]/42 to-[#17120a]/22"
                    />
                  )}

                  {/* 3D SWINGING FRONT COVER (Opening & Closing Animations — synced via onAnimationEnd!) */}
                  {(phase === 'opening' || phase === 'closing') && (
                    <div
                      onAnimationEnd={phase === 'opening' ? finishCoverOpen : finishCoverClose}
                      className={`passport-leaf-3d pointer-events-none absolute inset-y-0 left-1/2 z-40 w-1/2 ${
                        phase === 'opening' ? 'animate-cover-open' : 'animate-cover-close'
                      }`}
                    >
                      {/* Front Face: Buckram Cover */}
                      <div className="passport-leaf-face absolute inset-0 overflow-hidden rounded-r-[14px]">
                        {renderCoverFace(false)}
                      </div>
                      {/* Back Face: Theme-Matched Hardcover Board + Page 01 Bio Page */}
                      <div className="passport-board passport-leaf-back absolute inset-0 rounded-l-[14px] py-[7px] pl-[7px]">
                        <div className="relative h-full w-full overflow-hidden rounded-l-[8px] bg-[#F4EFE2]">
                          {renderBioPage('01')}
                          <div
                            aria-hidden="true"
                            className="passport-spine-left pointer-events-none absolute inset-y-0 right-0 w-10"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 3D INTERIOR TURNING LEAF (Next & Prev Spreads — synced via onAnimationEnd!) */}
                  {leafTurn && (
                    <div
                      key={`${leafTurn.dir}-${leafTurn.from}-${leafTurn.to}`}
                      onAnimationEnd={() => finishLeafTurn(leafTurn.to)}
                      className={`passport-leaf-3d pointer-events-none absolute inset-y-[7px] left-1/2 z-40 w-[calc(50%-7px)] ${
                        leafTurn.dir === 'next' ? 'animate-leaf-forward' : 'animate-leaf-backward'
                      }`}
                    >
                      {/* Front Face (Right-side page) */}
                      <div className="passport-leaf-face absolute inset-0 overflow-hidden rounded-r-[8px] shadow-[0_12px_30px_rgba(0,0,0,0.22)]">
                        {renderSpreadPage(
                          leafTurn.dir === 'next' ? leafTurn.from : leafTurn.to,
                          'right'
                        )}
                        <div
                          aria-hidden="true"
                          className="passport-spine-right pointer-events-none absolute inset-y-0 left-0 w-10"
                        />
                      </div>

                      {/* Back Face (Left-side page) */}
                      <div className="passport-leaf-back absolute inset-0 overflow-hidden rounded-l-[8px] shadow-[0_12px_30px_rgba(0,0,0,0.22)]">
                        {renderSpreadPage(
                          leafTurn.dir === 'next' ? leafTurn.to : leafTurn.from,
                          'left'
                        )}
                        <div
                          aria-hidden="true"
                          className="passport-spine-left pointer-events-none absolute inset-y-0 right-0 w-10"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ================= MOBILE TACTILE SINGLE-PAGE BOOKLET (<md) ================= */}
        <div className="flex w-full justify-center md:hidden">
          {phase === 'cover' ? (
            <div className="relative aspect-[0.72/1] w-full max-w-[336px]">
              <div
                aria-hidden="true"
                className="passport-closed-pages absolute inset-y-[6px] -right-[6px] w-[8px] rounded-r-[3px]"
              />
              <button
                type="button"
                onClick={turnMobileNext}
                aria-label={t.bookletOpenAction}
                className="block h-full w-full text-left"
              >
                {renderCoverFace(true)}
              </button>
            </div>
          ) : (
            <div className="passport-board passport-spread-shell relative w-full max-w-[392px] rounded-[12px] p-[5px]">
              <div
                key={`mob-${mobilePage}-${mobileFlipKey}`}
                className={`flex h-[min(512px,70dvh)] flex-col overflow-y-auto rounded-[8px] bg-[#F4EFE2] ${
                  mobileAnim === 'next'
                    ? 'animate-mobile-next'
                    : mobileAnim === 'prev'
                      ? 'animate-mobile-prev'
                      : ''
                }`}
              >
                {mobilePage === 0
                  ? renderBioPage('01')
                  : renderVisaPage(
                      mobileStamps,
                      String(mobilePage + 1).padStart(2, '0'),
                      mobilePage === 1
                    )}
              </div>
            </div>
          )}
        </div>

        {/* UNDERSTATED DESK PAGINATION BAR */}
        <div className="mt-4 flex items-center justify-center gap-3 text-[11.5px] text-[#E8E2D5]/80">
          {/* Desktop Controls */}
          <div className="hidden items-center gap-3 md:flex">
            {phase === 'cover' ? (
              <button
                type="button"
                onClick={openCover}
                className="font-mono-tabular tracking-[0.12em] text-[#D5B56E] transition hover:text-[#F0DCAC]"
              >
                {t.bookletOpenAction} →
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={!canTurnDesktopPrev || Boolean(leafTurn)}
                  onClick={turnDesktopPrev}
                  className="rounded px-2.5 py-1 transition hover:bg-[#E8E2D5]/10 disabled:opacity-30"
                >
                  ‹ {currentShownSpread === 0 ? t.bookletCoverLabel : t.bookletPrevPage}
                </button>

                <span className="font-mono-tabular min-w-[92px] text-center text-[11px] tracking-[0.1em] text-[#D5B56E]">
                  {String(currentShownSpread * 2 + 1).padStart(2, '0')}–
                  {String(currentShownSpread * 2 + 2).padStart(2, '0')} /{' '}
                  {String(totalDesktopSpreads * 2).padStart(2, '0')}
                </span>

                <button
                  type="button"
                  disabled={!canTurnDesktopNext || Boolean(leafTurn)}
                  onClick={turnDesktopNext}
                  className="rounded px-2.5 py-1 transition hover:bg-[#E8E2D5]/10 disabled:opacity-30"
                >
                  {t.bookletNextPage} ›
                </button>
              </>
            )}
          </div>

          {/* Mobile Controls */}
          <div className="flex items-center gap-3 md:hidden">
            {phase === 'cover' ? (
              <button
                type="button"
                onClick={turnMobileNext}
                className="font-mono-tabular tracking-[0.12em] text-[#D5B56E]"
              >
                {t.bookletOpenAction} →
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={turnMobilePrev}
                  className="rounded px-2.5 py-1 hover:bg-[#E8E2D5]/10"
                >
                  ‹ {mobilePage === 0 ? t.bookletCoverLabel : t.bookletPrevPage}
                </button>

                <span className="font-mono-tabular min-w-[74px] text-center text-[11px] tracking-[0.1em] text-[#D5B56E]">
                  {String(mobilePage + 1).padStart(2, '0')} / {String(totalMobilePages).padStart(2, '0')}
                </span>

                <button
                  type="button"
                  disabled={mobilePage >= totalMobilePages - 1}
                  onClick={turnMobileNext}
                  className="rounded px-2.5 py-1 hover:bg-[#E8E2D5]/10 disabled:opacity-30"
                >
                  {t.bookletNextPage} ›
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

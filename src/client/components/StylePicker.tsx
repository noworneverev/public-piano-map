import { useEffect, useRef, useState } from 'react';
import type { Locale, ThemeMode, UiStyle } from '../../shared/types';
import type { Translations } from '../lib/i18n';
import { MoonIcon, SunIcon } from './Icons';

interface StylePickerProps {
  t: Translations;
  uiStyle: UiStyle;
  onChangeStyle: (next: UiStyle) => void;
  theme: ThemeMode;
  onToggleTheme?: () => void;
  locale?: Locale;
  onChangeLocale?: (next: Locale) => void;
  /** Mobile top bar mode: 44x44 compact swatch trigger + embedded Light/Dark & Language controls */
  compactMobile?: boolean;
}

const STYLE_ORDER: UiStyle[] = ['editorial', 'cream-journal', 'marshmallow', 'grid-zine'];

const SWATCH_DOTS: Record<UiStyle, [string, string]> = {
  editorial: ['#FCFBF9', '#C84B31'],
  'cream-journal': ['#FFFBF0', '#C95B33'],
  marshmallow: ['#F7EEF8', '#C94E7E'],
  'grid-zine': ['#FAF9F4', '#2355A8'],
};

function StyleThumbnail({ styleId }: { styleId: UiStyle }) {
  if (styleId === 'cream-journal') {
    return (
      <span
        aria-hidden="true"
        className="relative flex h-9 w-12 shrink-0 items-center justify-center overflow-hidden border border-[#7A5734]/35 bg-[#FFFBF0]"
        style={{
          borderRadius: '10px',
          backgroundImage: 'radial-gradient(rgba(154,114,72,0.22) 1px, transparent 1px)',
          backgroundSize: '6px 6px',
          boxShadow: '0 2px 0 rgba(122,87,52,0.18)',
        }}
      >
        <span
          className="h-4.5 w-4.5 rounded-[5px] border-2 border-[#FFFDF7] bg-[#C95B33] shadow-[0_0_0_1px_#3E2B1F,0_2px_0_rgba(92,62,34,0.24)]"
          style={{ transform: 'rotate(-6deg)' }}
        />
        <span className="absolute right-1.5 bottom-1.5 h-1.5 w-3 rounded-full bg-[#448554]/70" />
      </span>
    );
  }

  if (styleId === 'marshmallow') {
    return (
      <span
        aria-hidden="true"
        className="relative flex h-9 w-12 shrink-0 items-center justify-center overflow-hidden border border-[#9A76B8]/35"
        style={{
          borderRadius: '12px',
          background: 'linear-gradient(155deg, #FFFFFF 0%, #FCEEF6 55%, #EFE4FA 100%)',
          boxShadow: '0 4px 10px -2px rgba(134,92,168,0.25)',
        }}
      >
        <span className="h-4 w-7 rounded-full border-2 border-white bg-[#C94E7E] shadow-[0_2px_6px_rgba(201,78,126,0.35)]" />
        <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#8D7CC9]/65" />
      </span>
    );
  }

  if (styleId === 'grid-zine') {
    return (
      <span
        aria-hidden="true"
        className="relative flex h-9 w-12 shrink-0 items-center justify-center overflow-hidden border border-[#1E232A] bg-[#FAF9F4]"
        style={{
          borderRadius: '2px',
          backgroundImage:
            'linear-gradient(to right, rgba(45,82,134,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(45,82,134,0.16) 1px, transparent 1px)',
          backgroundSize: '6px 6px',
          boxShadow: '2px 2px 0 rgba(30,35,42,0.18)',
        }}
      >
        <span className="h-4 w-4 rounded-[2px] border border-[#1E232A] bg-[#2355A8] shadow-[1.5px_1.5px_0_rgba(30,35,42,0.3)]" />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className="relative flex h-9 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[#171614]/20 bg-[#FCFBF9]"
    >
      <span className="h-4 w-4 rounded-full border-[1.5px] border-[#171614] bg-white">
        <span className="mt-1 ml-1 block h-1.5 w-1.5 rounded-full bg-[#C84B31]" />
      </span>
      <span className="absolute right-1.5 bottom-1.5 left-1.5 h-px bg-[#171614]/15" />
    </span>
  );
}

export function StylePicker({
  t,
  uiStyle,
  onChangeStyle,
  theme,
  onToggleTheme,
  locale,
  onChangeLocale,
  compactMobile = false,
}: StylePickerProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const [paperDot, accentDot] = SWATCH_DOTS[uiStyle];
  const activeMeta = t.uiStyleMeta[uiStyle];

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        title={`${t.stylePickerTitle} · ${activeMeta.name}`}
        aria-label={`${t.stylePickerTitle}: ${activeMeta.name}`}
        className={`ui-control flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-[var(--shadow-control)] transition hover:bg-[var(--bg-hover)] ${
          compactMobile ? 'h-11 w-11' : 'h-9 px-2.5 text-[12px] font-medium'
        } ${open ? 'relative z-50' : ''}`}
      >
        {/* Minimalist dual-dot stationery swatch emblem */}
        <span className="relative flex h-4.5 w-5.5 shrink-0 items-center" aria-hidden="true">
          <span
            className="h-3.5 w-3.5 rounded-full border border-[var(--border-strong)]"
            style={{ backgroundColor: paperDot }}
          />
          <span
            className="-ml-1.5 h-3.5 w-3.5 rounded-full border border-[var(--bg-surface)]"
            style={{ backgroundColor: accentDot }}
          />
        </span>
        {!compactMobile && (
          <span className="hidden whitespace-nowrap xl:inline">{activeMeta.name}</span>
        )}
      </button>

      {compactMobile && open && (
        <div
          aria-hidden="true"
          onClick={() => setOpen(false)}
          className="pointer-events-auto fixed inset-0 z-40 bg-black/22 backdrop-blur-[1px]"
        />
      )}

      {open && (
        <div
          role="menu"
          aria-label={t.stylePickerTitle}
          className={`ui-popover atlas-scroll absolute top-[calc(100%+8px)] z-50 max-h-[calc(100dvh-84px)] w-[min(276px,calc(100vw-24px))] overflow-y-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-elevated)] p-3 shadow-[var(--shadow-panel)] ${
            compactMobile ? '-right-[72px] sm:right-0' : 'right-0'
          }`}
        >
          {compactMobile && locale && onChangeLocale && (
            <div className="mb-2.5 border-b border-[var(--border-hairline)] pb-2.5">
              <div className="mb-1.5 px-0.5 text-[11px] font-semibold tracking-[0.06em] text-[var(--ink-tertiary)] uppercase">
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
                    className={`rounded-md py-1.5 text-[11.5px] font-medium transition ${
                      locale === item.code
                        ? 'bg-[var(--accent)] text-white'
                        : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mb-2 flex items-center justify-between px-0.5">
            <span className="text-[11px] font-semibold tracking-[0.06em] text-[var(--ink-tertiary)] uppercase">
              {t.stylePickerTitle}
            </span>
            <span className="text-[11px] text-[var(--ink-secondary)]">{activeMeta.name}</span>
          </div>

          {compactMobile && onToggleTheme && (
            <div className="mb-2.5 grid grid-cols-2 gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5 text-[12px] font-medium">
              <button
                type="button"
                onClick={() => {
                  if (theme !== 'light') onToggleTheme();
                }}
                className={`flex items-center justify-center gap-1.5 rounded py-1.5 transition ${
                  theme === 'light'
                    ? 'bg-[var(--bg-surface-elevated)] text-[var(--ink-primary)] shadow-xs'
                    : 'text-[var(--ink-secondary)]'
                }`}
              >
                <SunIcon size={13.5} />
                <span>{t.styleLightMode}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (theme !== 'dark') onToggleTheme();
                }}
                className={`flex items-center justify-center gap-1.5 rounded py-1.5 transition ${
                  theme === 'dark'
                    ? 'bg-[var(--bg-surface-elevated)] text-[var(--ink-primary)] shadow-xs'
                    : 'text-[var(--ink-secondary)]'
                }`}
              >
                <MoonIcon size={13.5} />
                <span>{t.styleDarkMode}</span>
              </button>
            </div>
          )}

          <div className="space-y-1.5">
            {STYLE_ORDER.map((id) => {
              const meta = t.uiStyleMeta[id];
              const isSelected = uiStyle === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isSelected}
                  onClick={() => {
                    onChangeStyle(id);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-lg border px-2.5 py-2 text-left transition ${
                    isSelected
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-transparent hover:border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <StyleThumbnail styleId={id} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold text-[var(--ink-primary)]">
                      {meta.name}
                    </div>
                    <div className="truncate text-[11px] text-[var(--ink-secondary)]">
                      {meta.subtitle}
                    </div>
                  </div>
                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[10px] font-bold text-white"
                    >
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

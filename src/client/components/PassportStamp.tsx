import type { PassportStampData } from '../lib/passportBooklet';
import { GrandPianoIcon, UprightPianoIcon } from './Icons';

interface PassportStampProps {
  stamp: PassportStampData;
  onClick?: () => void;
}

export function PassportStamp({ stamp, onClick }: PassportStampProps) {
  const { shape, ink, tiltDeg, countryCode, cityLabel, title, dateCode, piecePlayed, pianoType } =
    stamp;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!stamp.piano}
      style={{
        transform: `rotate(${tiltDeg}deg)`,
        color: ink.hex,
      }}
      className="group relative flex aspect-[1.24/1] w-full items-center justify-center p-1.5 text-center transition-transform duration-200 hover:z-10 hover:scale-[1.04] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B63B25] disabled:cursor-default"
    >
      {/* Crisp Architectural SVG Stamp Border */}
      <svg
        viewBox="0 0 200 160"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        {shape === 'circle' ? (
          <>
            <circle cx="100" cy="80" r="74" fill={ink.soft} stroke="currentColor" strokeWidth="2.4" />
            <circle
              cx="100"
              cy="80"
              r="67"
              stroke="currentColor"
              strokeWidth="1.15"
              strokeDasharray="4 3"
              opacity="0.82"
            />
            {/* 4 cardinal station-stamp registration notches */}
            <path
              d="M100 6V13M100 147V154M26 80H33M167 80H174"
              stroke="currentColor"
              strokeWidth="1.5"
              opacity="0.7"
            />
          </>
        ) : shape === 'hex' ? (
          <>
            <polygon
              points="100,8 184,42 184,118 100,152 16,118 16,42"
              fill={ink.soft}
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <polygon
              points="100,15 177,46 177,114 100,145 23,114 23,46"
              stroke="currentColor"
              strokeWidth="1.05"
              strokeLinejoin="round"
              opacity="0.75"
            />
          </>
        ) : (
          <>
            <rect
              x="9"
              y="14"
              width="182"
              height="132"
              rx="10"
              fill={ink.soft}
              stroke="currentColor"
              strokeWidth="2.3"
            />
            <rect
              x="15"
              y="20"
              width="170"
              height="120"
              rx="6"
              stroke="currentColor"
              strokeWidth="1.05"
              opacity="0.78"
            />
            <path
              d="M28 45H172M28 117H172"
              stroke="currentColor"
              strokeWidth="0.9"
              strokeDasharray="2 3"
              opacity="0.55"
            />
          </>
        )}
      </svg>

      {/* Safe Ink-Tinted Multilingual Typography Layer */}
      <div
        className={`relative z-10 flex w-full flex-col items-center justify-center ${
          shape === 'circle' ? 'max-w-[72%] gap-0.5' : 'max-w-[82%] gap-0.5'
        }`}
      >
        <div className="font-mono-tabular flex items-center gap-1 text-[9.5px] font-bold tracking-[0.08em] uppercase opacity-90">
          {pianoType === 'grand' ? (
            <GrandPianoIcon size={10} className="shrink-0" />
          ) : (
            <UprightPianoIcon size={10} className="shrink-0" />
          )}
          <span className="truncate">
            {countryCode} · {cityLabel}
          </span>
        </div>

        <div className="font-editorial line-clamp-2 px-1 text-[11.5px] leading-[1.22] font-semibold tracking-[-0.01em] sm:text-[12px]">
          {title}
        </div>

        <div className="font-mono-tabular text-[9.5px] font-semibold tracking-[0.06em] opacity-85">
          {dateCode}
        </div>

        {piecePlayed && (
          <div className="font-editorial w-full truncate px-1 text-[10px] italic opacity-80">
            ♪ {piecePlayed}
          </div>
        )}
      </div>
    </button>
  );
}

export function EmptyStampSlot({ label }: { label: string }) {
  return (
    <div className="flex aspect-[1.24/1] w-full flex-col items-center justify-center rounded-lg border border-dashed border-[#171614]/15 bg-[#171614]/[0.015] px-2 text-center select-none">
      <span className="h-5 w-5 rounded-full border border-dashed border-[#171614]/18" />
      <span className="font-mono-tabular mt-1.5 text-[9.5px] tracking-[0.1em] text-[#7A746A]/65 uppercase">
        {label}
      </span>
    </div>
  );
}

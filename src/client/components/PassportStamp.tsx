import type { PassportStampData } from '../lib/passportBooklet';
import { GrandPianoIcon, UprightPianoIcon } from './Icons';

interface PassportStampProps {
  stamp: PassportStampData;
  onClick?: () => void;
}

/**
 * Shared SVG ink-distress filter mounted once inside the passport booklet
 * so stamped borders & type take on authentic dry-ink paper absorption rather than flat vector lines.
 */
export function PassportInkFilterDefs() {
  return (
    <svg width="0" height="0" className="pointer-events-none absolute" aria-hidden="true">
      <defs>
        <filter id="passport-ink-rough" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.85"
            numOctaves="2"
            seed="7"
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="1.15"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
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
      className="group relative flex aspect-[1.24/1] w-full items-center justify-center p-1.5 text-center mix-blend-multiply transition-transform duration-200 hover:z-10 hover:scale-[1.04] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B63B25] disabled:cursor-default"
    >
      {/* Authentic Hand-Pressed SVG Rubber Stamp Frame */}
      <svg
        viewBox="0 0 200 160"
        fill="none"
        aria-hidden="true"
        style={{ filter: 'url(#passport-ink-rough)' }}
        className="pointer-events-none absolute inset-0 h-full w-full opacity-92"
      >
        {shape === 'circle' ? (
          <>
            <circle cx="100" cy="80" r="73" stroke="currentColor" strokeWidth="2.3" />
            <circle
              cx="100"
              cy="80"
              r="65.5"
              stroke="currentColor"
              strokeWidth="1.05"
              strokeDasharray="3.5 2.5"
              opacity="0.8"
            />
            <path
              d="M100 7V15M100 145V153M27 80H35M165 80H173"
              stroke="currentColor"
              strokeWidth="1.4"
              opacity="0.72"
            />
            <path
              d="M52 54H148M52 108H148"
              stroke="currentColor"
              strokeWidth="0.75"
              opacity="0.5"
            />
          </>
        ) : shape === 'hex' ? (
          <>
            <polygon
              points="100,9 182,42 182,118 100,151 18,118 18,42"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <polygon
              points="100,16 175,46 175,114 100,144 25,114 25,46"
              stroke="currentColor"
              strokeWidth="0.95"
              strokeLinejoin="round"
              opacity="0.74"
            />
          </>
        ) : (
          <>
            <rect
              x="10"
              y="15"
              width="180"
              height="130"
              rx="8"
              stroke="currentColor"
              strokeWidth="2.2"
            />
            <rect
              x="16"
              y="21"
              width="168"
              height="118"
              rx="4.5"
              stroke="currentColor"
              strokeWidth="0.95"
              opacity="0.76"
            />
            <path
              d="M26 45H174M26 116H174"
              stroke="currentColor"
              strokeWidth="0.8"
              strokeDasharray="2 3"
              opacity="0.58"
            />
          </>
        )}
      </svg>

      {/* Safe Ink-Absorbed Multilingual Typography Layer */}
      <div
        className={`relative z-10 flex w-full flex-col items-center justify-center opacity-90 ${
          shape === 'circle' ? 'max-w-[70%] gap-0.5' : 'max-w-[82%] gap-0.5'
        }`}
      >
        <div className="font-mono-tabular flex items-center gap-1 text-[9px] font-bold tracking-[0.1em] uppercase">
          {pianoType === 'grand' ? (
            <GrandPianoIcon size={10} className="shrink-0" />
          ) : (
            <UprightPianoIcon size={10} className="shrink-0" />
          )}
          <span className="truncate">
            {countryCode} · {cityLabel}
          </span>
        </div>

        <div className="font-editorial line-clamp-2 px-1 text-[11.5px] leading-[1.2] font-semibold tracking-[-0.01em] sm:text-[12px]">
          {title}
        </div>

        <div className="font-mono-tabular text-[9.5px] font-semibold tracking-[0.08em] opacity-85">
          {dateCode}
        </div>

        {piecePlayed && (
          <div className="font-editorial w-full truncate px-1 text-[9.5px] italic opacity-80">
            ♪ {piecePlayed}
          </div>
        )}
      </div>
    </button>
  );
}

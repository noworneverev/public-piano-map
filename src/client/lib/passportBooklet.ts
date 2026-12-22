import type { AuthUser, Locale, Piano, PianoCheckin, PianoType } from '../../shared/types';

export type StampShape = 'circle' | 'rect' | 'hex';

export interface StampInk {
  name: 'vermilion' | 'indigo' | 'pine' | 'ochre';
  hex: string;
  soft: string;
}

export interface PassportStampData {
  checkin: PianoCheckin;
  piano: Piano | null;
  pianoType: PianoType;
  shape: StampShape;
  ink: StampInk;
  tiltDeg: number;
  dateCode: string;
  countryCode: string;
  cityLabel: string;
  title: string;
  piecePlayed: string | null;
  stampIndex: number;
}

const LOCAL_HOLDER_KEY = 'ppm_passport_holder_v1';
const LOCAL_PASSPORT_ID_KEY = 'ppm_passport_id_v1';

const STAMP_INKS: Record<StampInk['name'], StampInk> = {
  vermilion: { name: 'vermilion', hex: '#B63B25', soft: 'rgba(182, 59, 37, 0.10)' },
  indigo: { name: 'indigo', hex: '#244872', soft: 'rgba(36, 72, 114, 0.10)' },
  pine: { name: 'pine', hex: '#1E6044', soft: 'rgba(30, 96, 68, 0.10)' },
  ochre: { name: 'ochre', hex: '#96611E', soft: 'rgba(150, 97, 30, 0.10)' },
};

const INK_LIST: StampInk[] = [
  STAMP_INKS.vermilion,
  STAMP_INKS.indigo,
  STAMP_INKS.pine,
  STAMP_INKS.ochre,
];

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getCustomHolderName(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(LOCAL_HOLDER_KEY)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function saveCustomHolderName(name: string): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = name.trim().slice(0, 32);
    if (clean) {
      window.localStorage.setItem(LOCAL_HOLDER_KEY, clean);
    } else {
      window.localStorage.removeItem(LOCAL_HOLDER_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function getPassportNumber(user: AuthUser | null): string {
  if (user?.uid) {
    const code = hashString(`uid:${user.uid}`).toString(16).toUpperCase().padStart(6, '0').slice(0, 6);
    return `PPM-${code.slice(0, 2)}-${code.slice(2, 6)}`;
  }
  if (typeof window !== 'undefined') {
    try {
      let saved = window.localStorage.getItem(LOCAL_PASSPORT_ID_KEY);
      if (!saved) {
        const rand = crypto.randomUUID().replace(/-/g, '').toUpperCase().slice(0, 6);
        saved = `PPM-${rand.slice(0, 2)}-${rand.slice(2, 6)}`;
        window.localStorage.setItem(LOCAL_PASSPORT_ID_KEY, saved);
      }
      return saved;
    } catch {
      // ignore storage errors
    }
  }
  return 'PPM-26-0001';
}

export function buildMrzLines(
  holderName: string,
  passportNo: string,
  stats: { pianos: number; cities: number; countries: number }
): [string, string] {
  const asciiName = holderName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '<')
    .replace(/^<+|<+$/g, '') || 'TRAVELING<PIANIST';

  const line1Raw = `P<PPM${asciiName}`;
  const line1 = line1Raw.slice(0, 44).padEnd(44, '<');

  const cleanNo = passportNo.replace(/[^A-Z0-9]/g, '').toUpperCase();
  const p = String(stats.pianos).padStart(4, '0');
  const ci = String(stats.cities).padStart(3, '0');
  const co = String(stats.countries).padStart(3, '0');
  const line2Raw = `${cleanNo}<${p}PNO<${ci}CTY<${co}CTRY`;
  const line2 = line2Raw.slice(0, 44).padEnd(44, '<');

  return [line1, line2];
}

export function formatStampDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '----.--.--';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}.${m}.${day}`;
}

function pickInk(countryCode: string, hash: number): StampInk {
  const cc = countryCode.toUpperCase();
  if (['JP', 'TW', 'KR', 'HK', 'SG'].includes(cc)) {
    return hash % 3 === 0 ? STAMP_INKS.indigo : STAMP_INKS.vermilion;
  }
  if (['FR', 'GB', 'DE', 'IT', 'ES', 'CH', 'NL', 'AT', 'BE', 'CZ', 'SE', 'NO'].includes(cc)) {
    return hash % 3 === 0 ? STAMP_INKS.ochre : STAMP_INKS.indigo;
  }
  if (['US', 'CA', 'AU', 'NZ', 'BR', 'MX'].includes(cc)) {
    return hash % 3 === 0 ? STAMP_INKS.vermilion : STAMP_INKS.pine;
  }
  return INK_LIST[hash % INK_LIST.length];
}

export function buildPassportStamps(
  checkins: PianoCheckin[],
  pianoById: Map<string, Piano>
): PassportStampData[] {
  const total = checkins.length;
  return checkins.map((checkin, idx) => {
    const piano = pianoById.get(checkin.pianoId) ?? null;
    const pianoType: PianoType = piano?.pianoType ?? 'upright';
    const shape: StampShape =
      pianoType === 'grand' ? 'circle' : pianoType === 'digital' ? 'hex' : 'rect';
    const h = hashString(`${checkin.id}:${checkin.pianoId}`);
    const countryCode = (piano?.countryCode || 'ZZ').toUpperCase();
    const ink = pickInk(countryCode, h);
    // Deterministic gentle hand-stamped angle between -5.2 and +5.2 deg (never 0)
    const rawAngle = ((h % 105) - 52) / 10;
    const tiltDeg = Math.abs(rawAngle) < 1.0 ? (rawAngle >= 0 ? 1.8 : -1.8) : rawAngle;

    return {
      checkin,
      piano,
      pianoType,
      shape,
      ink,
      tiltDeg,
      dateCode: formatStampDate(checkin.playedAt),
      countryCode,
      cityLabel: (piano?.city || 'WORLD').toUpperCase(),
      title: piano?.name ?? checkin.pianoId,
      piecePlayed: checkin.piecePlayed,
      stampIndex: total - idx,
    };
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawHexagon(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 6;
    const x = cx + rx * Math.cos(angle);
    const y = cy + ry * Math.sin(angle);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function truncateCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return `${cut}…`;
}

function drawCanvasStamp(
  ctx: CanvasRenderingContext2D,
  stamp: PassportStampData,
  cx: number,
  cy: number,
  boxW: number,
  boxH: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((stamp.tiltDeg * Math.PI) / 180);
  ctx.strokeStyle = stamp.ink.hex;
  ctx.fillStyle = stamp.ink.hex;

  if (stamp.shape === 'circle') {
    const r = Math.min(boxW, boxH) * 0.48;
    ctx.globalAlpha = 0.08;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.92;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, r - 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (stamp.shape === 'hex') {
    const rx = boxW * 0.47;
    const ry = boxH * 0.48;
    ctx.globalAlpha = 0.07;
    drawHexagon(ctx, 0, 0, rx, ry);
    ctx.fill();
    ctx.globalAlpha = 0.92;
    ctx.lineWidth = 2.4;
    drawHexagon(ctx, 0, 0, rx, ry);
    ctx.stroke();
    ctx.lineWidth = 1.1;
    drawHexagon(ctx, 0, 0, rx - 6, ry - 6);
    ctx.stroke();
  } else {
    const w = boxW * 0.92;
    const h = boxH * 0.84;
    ctx.globalAlpha = 0.07;
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 10);
    ctx.fill();
    ctx.globalAlpha = 0.92;
    ctx.lineWidth = 2.5;
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 10);
    ctx.stroke();
    ctx.lineWidth = 1.1;
    drawRoundedRect(ctx, -w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 6);
    ctx.stroke();
  }

  ctx.globalAlpha = 0.94;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const maxW = stamp.shape === 'circle' ? boxW * 0.66 : boxW * 0.78;
  ctx.font = '700 13px "IBM Plex Mono", monospace';
  const locLine = truncateCanvasText(ctx, `${stamp.countryCode} · ${stamp.cityLabel}`, maxW);
  ctx.fillText(locLine, 0, -34);

  ctx.font = '600 15px "Noto Serif TC", "Noto Serif JP", Georgia, serif';
  const titleLine = truncateCanvasText(ctx, stamp.title, maxW);
  ctx.fillText(titleLine, 0, -4);

  ctx.font = '600 13px "IBM Plex Mono", monospace';
  ctx.fillText(stamp.dateCode, 0, 22);

  if (stamp.piecePlayed) {
    ctx.globalAlpha = 0.82;
    ctx.font = 'italic 12px "Newsreader", Georgia, serif';
    const pieceLine = truncateCanvasText(ctx, `♪ ${stamp.piecePlayed}`, maxW);
    ctx.fillText(pieceLine, 0, 42);
  }

  ctx.restore();
}

export async function exportPassportSpreadPng(params: {
  holderName: string;
  passportNo: string;
  stats: { pianos: number; cities: number; countries: number };
  countries: string[];
  stamps: PassportStampData[];
  locale: Locale;
  pageOffset?: number;
}): Promise<void> {
  const { holderName, passportNo, stats, countries, stamps, locale, pageOffset = 0 } = params;
  const W = 1600;
  const H = 1040;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  // Desk matte dark warm slate surround
  ctx.fillStyle = '#1E2128';
  ctx.fillRect(0, 0, W, H);

  // Subtle book cover edge sticking out behind archival pages
  const bx = 74;
  const by = 68;
  const bw = W - 148;
  const bh = H - 136;

  ctx.fillStyle = '#141923';
  drawRoundedRect(ctx, bx - 10, by - 10, bw + 20, bh + 20, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(201, 164, 92, 0.45)';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, bx - 6, by - 6, bw + 12, bh + 12, 18);
  ctx.stroke();

  // Warm archival cotton paper open spread
  ctx.fillStyle = '#F7F3E9';
  drawRoundedRect(ctx, bx, by, bw, bh, 14);
  ctx.fill();

  // Subtle dotted passport security grid on paper
  ctx.fillStyle = 'rgba(23, 22, 20, 0.04)';
  for (let gx = bx + 28; gx < bx + bw - 20; gx += 24) {
    for (let gy = by + 28; gy < by + bh - 20; gy += 24) {
      ctx.fillRect(gx, gy, 1.5, 1.5);
    }
  }

  // Realistic center spine fold shadow
  const midX = W / 2;
  const spineGrad = ctx.createLinearGradient(midX - 44, 0, midX + 44, 0);
  spineGrad.addColorStop(0, 'rgba(23, 22, 20, 0)');
  spineGrad.addColorStop(0.45, 'rgba(23, 22, 20, 0.11)');
  spineGrad.addColorStop(0.5, 'rgba(23, 22, 20, 0.22)');
  spineGrad.addColorStop(0.55, 'rgba(23, 22, 20, 0.09)');
  spineGrad.addColorStop(1, 'rgba(23, 22, 20, 0)');
  ctx.fillStyle = spineGrad;
  ctx.fillRect(midX - 44, by, 88, bh);

  // LEFT PAGE (Holder Data & World Record)
  const lpX = bx + 54;
  const lpW = bw / 2 - 104;

  ctx.fillStyle = '#7A746A';
  ctx.font = '600 13px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('PUBLIC PIANO PASSPORT · HOLDER', lpX, by + 52);
  ctx.textAlign = 'right';
  ctx.fillText('01', midX - 48, by + 52);

  ctx.strokeStyle = 'rgba(23, 22, 20, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(lpX, by + 68);
  ctx.lineTo(midX - 48, by + 68);
  ctx.stroke();

  // Editorial Brand Title
  ctx.textAlign = 'left';
  ctx.fillStyle = '#171614';
  ctx.font = '600 34px "Newsreader", "Noto Serif TC", Georgia, serif';
  ctx.fillText(
    locale === 'zh-TW'
      ? '世界公共鋼琴護照'
      : locale === 'ja'
        ? 'ストリートピアノ旅券'
        : 'Piano Passport',
    lpX,
    by + 124
  );

  // Holder Name & Passport No.
  ctx.fillStyle = '#7A746A';
  ctx.font = '600 12px "IBM Plex Mono", monospace';
  ctx.fillText('HOLDER / 持有人', lpX, by + 178);
  ctx.fillStyle = '#171614';
  ctx.font = '600 24px "IBM Plex Sans", "Noto Sans TC", sans-serif';
  ctx.fillText(truncateCanvasText(ctx, holderName, lpW), lpX, by + 210);

  ctx.fillStyle = '#7A746A';
  ctx.font = '600 12px "IBM Plex Mono", monospace';
  ctx.fillText('PASSPORT NO.', lpX, by + 258);
  ctx.fillStyle = '#B63B25';
  ctx.font = '600 19px "IBM Plex Mono", monospace';
  ctx.fillText(passportNo, lpX, by + 286);

  // 3 Architectural KPI Boxes
  const kpiY = by + 332;
  const kpiW = (lpW - 24) / 3;
  const kpiLabels =
    locale === 'zh-TW'
      ? ['鋼琴', '城市', '國家']
      : locale === 'ja'
        ? ['台数', '都市', '国']
        : ['PIANOS', 'CITIES', 'COUNTRIES'];
  const kpiVals = [stats.pianos, stats.cities, stats.countries];

  for (let i = 0; i < 3; i++) {
    const kx = lpX + i * (kpiW + 12);
    ctx.fillStyle = '#FCFBF8';
    drawRoundedRect(ctx, kx, kpiY, kpiW, 102, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(23, 22, 20, 0.14)';
    ctx.lineWidth = 1;
    drawRoundedRect(ctx, kx, kpiY, kpiW, 102, 10);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#171614';
    ctx.font = '600 36px "IBM Plex Mono", monospace';
    ctx.fillText(String(kpiVals[i]), kx + kpiW / 2, kpiY + 46);

    ctx.fillStyle = '#7A746A';
    ctx.font = '500 13px "IBM Plex Sans", "Noto Sans TC", sans-serif';
    ctx.fillText(kpiLabels[i], kx + kpiW / 2, kpiY + 78);
  }

  // Country Stamp Strip
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7A746A';
  ctx.font = '600 12px "IBM Plex Mono", monospace';
  ctx.fillText('VISITED REGIONS', lpX, kpiY + 148);

  const visibleCountries = countries.slice(0, 14);
  if (visibleCountries.length === 0) {
    ctx.fillStyle = '#9C968B';
    ctx.font = 'italic 16px "Newsreader", Georgia, serif';
    ctx.fillText('Ready for your first public piano stamp…', lpX, kpiY + 184);
  } else {
    visibleCountries.forEach((cc, idx) => {
      const col = idx % 7;
      const row = Math.floor(idx / 7);
      const cx = lpX + col * 84;
      const cy = kpiY + 168 + row * 46;
      ctx.strokeStyle = 'rgba(36, 72, 114, 0.55)';
      ctx.lineWidth = 1.4;
      drawRoundedRect(ctx, cx, cy, 72, 34, 6);
      ctx.stroke();
      ctx.fillStyle = '#244872';
      ctx.textAlign = 'center';
      ctx.font = '600 15px "IBM Plex Mono", monospace';
      ctx.fillText(cc, cx + 36, cy + 22);
    });
  }

  // Bottom Authentic MRZ Strip on Left Page
  const [mrz1, mrz2] = buildMrzLines(holderName, passportNo, stats);
  const mrzY = by + bh - 92;
  ctx.fillStyle = 'rgba(23, 22, 20, 0.04)';
  drawRoundedRect(ctx, lpX - 10, mrzY - 22, lpW + 20, 74, 8);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#53514B';
  ctx.font = '500 14.5px "IBM Plex Mono", monospace';
  ctx.fillText(mrz1, lpX, mrzY + 4);
  ctx.fillText(mrz2, lpX, mrzY + 30);

  // RIGHT PAGE (6-Stamp Visa Page)
  const rpX = midX + 52;
  const rpW = bw / 2 - 104;
  const pageNum = String(pageOffset + 2).padStart(2, '0');

  ctx.fillStyle = '#7A746A';
  ctx.font = '600 13px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('VISAS · PIANO STAMPS', rpX, by + 52);
  ctx.textAlign = 'right';
  ctx.fillText(pageNum, bx + bw - 54, by + 52);

  ctx.strokeStyle = 'rgba(23, 22, 20, 0.12)';
  ctx.beginPath();
  ctx.moveTo(rpX, by + 68);
  ctx.lineTo(bx + bw - 54, by + 68);
  ctx.stroke();

  const pageStamps = stamps.slice(pageOffset * 6, pageOffset * 6 + 6);
  const cellW = rpW / 2;
  const cellH = (bh - 150) / 3;

  for (let i = 0; i < 6; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const cellCx = rpX + col * cellW + cellW / 2;
    const cellCy = by + 96 + row * cellH + cellH / 2;
    const st = pageStamps[i];

    if (st) {
      drawCanvasStamp(ctx, st, cellCx, cellCy, cellW - 24, cellH - 22);
    } else {
      ctx.save();
      ctx.strokeStyle = 'rgba(23, 22, 20, 0.11)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 5]);
      drawRoundedRect(ctx, cellCx - 96, cellCy - 66, 192, 132, 10);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(23, 22, 20, 0.22)';
      ctx.textAlign = 'center';
      ctx.font = '500 11px "IBM Plex Mono", monospace';
      ctx.fillText('NEXT PIANO', cellCx, cellCy + 4);
      ctx.restore();
    }
  }

  // Subtle Watermark at Desk Margin Bottom
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(247, 243, 233, 0.58)';
  ctx.font = '500 13px "IBM Plex Mono", monospace';
  ctx.fillText('PUBLIC PIANO MAP  ·  noworneverev.github.io/public-piano-map', W / 2, H - 26);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('PNG export failed');

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  a.href = url;
  a.download = `public-piano-passport-${today}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

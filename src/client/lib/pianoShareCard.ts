import type { Locale, Piano } from '../../shared/types';
import type { Translations } from './i18n';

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

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const chars = Array.from(text.trim());
  const lines: string[] = [];
  let current = '';

  for (const ch of chars) {
    const candidate = current + ch;
    if (ctx.measureText(candidate).width > maxWidth && current.length > 0) {
      lines.push(current);
      if (lines.length >= maxLines) {
        const last = lines[maxLines - 1];
        lines[maxLines - 1] = last.length > 1 ? `${last.slice(0, -1)}…` : `${last}…`;
        return lines;
      }
      current = ch === ' ' ? '' : ch;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function exportPianoShareCardPng(
  piano: Piano,
  t: Translations,
  locale: Locale
): Promise<void> {
  const W = 1200;
  const H = 675;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  // Warm archival paper card base
  ctx.fillStyle = '#F6F3EC';
  ctx.fillRect(0, 0, W, H);

  // Subtle cartographic dot grid
  ctx.fillStyle = 'rgba(23, 22, 20, 0.045)';
  for (let x = 28; x < W - 20; x += 28) {
    for (let y = 28; y < H - 20; y += 28) {
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }

  // Outer editorial hairline frame + vermilion accent spine
  ctx.strokeStyle = 'rgba(23, 22, 20, 0.14)';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, 28, 28, W - 56, H - 56, 16);
  ctx.stroke();

  ctx.fillStyle = '#C84B31';
  drawRoundedRect(ctx, 28, 28, 10, H - 56, 5);
  ctx.fill();

  const padX = 72;
  const contentW = W - padX * 2;

  // Top brand & type badge strip
  ctx.fillStyle = '#C84B31';
  ctx.font = '600 15px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('PUBLIC PIANO MAP', padX, 82);

  ctx.fillStyle = '#53514B';
  ctx.textAlign = 'right';
  ctx.font = '600 15px "IBM Plex Sans", "Noto Sans TC", "Noto Sans JP", sans-serif';
  const metaRight = [
    t.typeLabel[piano.pianoType],
    piano.isIndoor ? t.indoor : t.outdoor,
    t.accessLabel[piano.accessType],
  ].join('  ·  ');
  ctx.fillText(metaRight, W - padX, 82);

  ctx.strokeStyle = 'rgba(23, 22, 20, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX, 102);
  ctx.lineTo(W - padX, 102);
  ctx.stroke();

  // Piano Title (Editorial Serif)
  ctx.textAlign = 'left';
  ctx.fillStyle = '#171614';
  ctx.font = '600 44px "Newsreader", "Noto Serif TC", "Noto Serif JP", Georgia, serif';
  const titleLines = wrapLines(ctx, piano.name, contentW, 2);
  let cursorY = 166;
  for (const line of titleLines) {
    ctx.fillText(line, padX, cursorY);
    cursorY += 54;
  }

  // City / Country / Brand line
  ctx.fillStyle = '#53514B';
  ctx.font = '500 20px "IBM Plex Sans", "Noto Sans TC", "Noto Sans JP", sans-serif';
  const subtitleParts = [
    [piano.district, piano.city, piano.country].filter(Boolean).join(' · '),
    piano.brand ? `${piano.brand}${piano.model ? ` ${piano.model}` : ''}` : null,
  ].filter(Boolean);
  ctx.fillText(subtitleParts.join('   —   '), padX, cursorY + 4);
  cursorY += 46;

  // Exact Floor / Micro-Location Editorial Callout
  const spotText = piano.microLocation || piano.address || `${piano.city}, ${piano.country}`;
  const boxH = 128;
  ctx.fillStyle = '#ECE7DC';
  drawRoundedRect(ctx, padX, cursorY, contentW, boxH, 10);
  ctx.fill();
  ctx.fillStyle = '#C84B31';
  ctx.fillRect(padX, cursorY, 5, boxH);

  ctx.fillStyle = '#7F7C74';
  ctx.font = '600 13px "IBM Plex Mono", monospace';
  ctx.fillText(t.exactSpot.toUpperCase(), padX + 24, cursorY + 32);

  ctx.fillStyle = '#171614';
  ctx.font = '500 22px "IBM Plex Sans", "Noto Sans TC", "Noto Sans JP", sans-serif';
  const spotLines = wrapLines(ctx, spotText, contentW - 48, 2);
  spotLines.forEach((line, i) => {
    ctx.fillText(line, padX + 24, cursorY + 68 + i * 32);
  });
  cursorY += boxH + 34;

  // Compact Spec Columns (Hours, Rating, Time Limit, Coordinates)
  const specs: Array<{ label: string; value: string }> = [
    {
      label: t.openingHours,
      value: piano.hours.is24h
        ? '00:00–24:00 (24h)'
        : piano.hours.summary || (locale === 'zh-TW' ? '依現場公告' : locale === 'ja' ? '現地案内' : 'See venue'),
    },
    {
      label: t.conditionLabel,
      value: piano.conditionRating
        ? `${piano.conditionRating}/5 · ${t.conditionScale[piano.conditionRating]}`
        : t.statusLabel[piano.status],
    },
    {
      label: t.timeLimit,
      value: piano.rules.timeLimitMinutes
        ? t.minutesPerTurn(piano.rules.timeLimitMinutes)
        : t.noStrictLimit,
    },
    {
      label: 'GPS',
      value: `${piano.lat.toFixed(5)}, ${piano.lng.toFixed(5)}`,
    },
  ];

  const colW = contentW / specs.length;
  ctx.strokeStyle = 'rgba(23, 22, 20, 0.14)';
  ctx.beginPath();
  ctx.moveTo(padX, cursorY);
  ctx.lineTo(W - padX, cursorY);
  ctx.stroke();

  specs.forEach((s, idx) => {
    const sx = padX + idx * colW;
    ctx.fillStyle = '#7F7C74';
    ctx.font = '600 13px "IBM Plex Mono", monospace';
    ctx.fillText(s.label, sx, cursorY + 28);

    ctx.fillStyle = '#171614';
    ctx.font = '600 18px "IBM Plex Sans", "Noto Sans TC", "IBM Plex JP", sans-serif';
    const valLines = wrapLines(ctx, s.value, colW - 18, 1);
    ctx.fillText(valLines[0] ?? '', sx, cursorY + 58);
  });

  // Bottom Deep Link Footer
  const shareUrl = `noworneverev.github.io/public-piano-map/?p=${piano.slug}`;
  ctx.fillStyle = '#7F7C74';
  ctx.font = '500 14px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(shareUrl, padX, H - 54);
  ctx.textAlign = 'right';
  ctx.fillText('CC0 OPEN ATLAS · PUBLIC PIANO MAP', W - padX, H - 54);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Could not generate share card');

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `piano-${piano.slug.slice(0, 40)}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

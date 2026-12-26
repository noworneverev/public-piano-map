import type { DayKey, FreshnessLevel, OpenState, PianoHours, PianoStatus } from './types';

const DAY_ORDER: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

const WEEKDAY_MAP: Record<string, DayKey> = {
  Mon: 'mon',
  Tue: 'tue',
  Wed: 'wed',
  Thu: 'thu',
  Fri: 'fri',
  Sat: 'sat',
  Sun: 'sun',
};

// Cached Intl.DateTimeFormat per IANA timezone (~15x faster across 9,300+ pianos)
const formatterCache = new Map<string, Intl.DateTimeFormat | null>();

function getTzFormatter(timezone: string): Intl.DateTimeFormat | null {
  if (formatterCache.has(timezone)) {
    return formatterCache.get(timezone) ?? null;
  }
  try {
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    formatterCache.set(timezone, fmt);
    return fmt;
  } catch {
    formatterCache.set(timezone, null);
    return null;
  }
}

function getPreviousDay(dayKey: DayKey): DayKey {
  const idx = DAY_ORDER.indexOf(dayKey);
  return DAY_ORDER[(idx + 6) % 7];
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function getLocalTimeParts(
  timezone: string,
  now: Date = new Date()
): {
  dayKey: DayKey;
  minutesNow: number;
  timeLabel: string;
} {
  const formatter = getTzFormatter(timezone);
  if (formatter) {
    const parts = formatter.formatToParts(now);
    const weekday = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
    const hourRaw = parts.find((p) => p.type === 'hour')?.value ?? '12';
    const minuteRaw = parts.find((p) => p.type === 'minute')?.value ?? '00';
    const hour = Number(hourRaw) % 24;
    const minute = Number(minuteRaw);
    const timeLabel = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    return {
      dayKey: WEEKDAY_MAP[weekday] ?? 'mon',
      minutesNow: hour * 60 + minute,
      timeLabel,
    };
  }

  const hour = now.getUTCHours();
  const minute = now.getUTCMinutes();
  const days: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  return {
    dayKey: days[now.getUTCDay()],
    minutesNow: hour * 60 + minute,
    timeLabel: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} UTC`,
  };
}

export function computeOpenState(
  hours: PianoHours,
  timezone: string,
  status: PianoStatus,
  now: Date = new Date()
): OpenState {
  const { dayKey, minutesNow, timeLabel } = getLocalTimeParts(timezone, now);

  if (status === 'removed' || status === 'temporarily_closed') {
    return {
      isOpen: false,
      localTimeLabel: timeLabel,
      todayHoursLabel: hours.summary ?? null,
      closesAt: null,
      opensAt: null,
    };
  }

  if (hours.is24h) {
    return {
      isOpen: true,
      localTimeLabel: timeLabel,
      todayHoursLabel: '00:00–24:00',
      closesAt: null,
      opensAt: null,
    };
  }

  const daysMap = hours.days;
  if (!daysMap) {
    return {
      isOpen: null,
      localTimeLabel: timeLabel,
      todayHoursLabel: hours.summary ?? null,
      closesAt: null,
      opensAt: null,
    };
  }

  const todayRanges = daysMap[dayKey];
  const prevRanges = daysMap[getPreviousDay(dayKey)];
  const todayHoursLabel =
    todayRanges && todayRanges.length > 0
      ? todayRanges.map((r) => `${r.open}–${r.close}`).join(', ')
      : null;

  // 1. Check overnight spillover from yesterday (e.g., yesterday 18:00–02:00 and it is now 01:15)
  if (prevRanges && prevRanges.length > 0) {
    for (const range of prevRanges) {
      const openMin = parseMinutes(range.open);
      const closeMin = parseMinutes(range.close);
      if (closeMin < openMin && minutesNow < closeMin) {
        return {
          isOpen: true,
          localTimeLabel: timeLabel,
          todayHoursLabel: todayHoursLabel ?? `${range.open}–${range.close}`,
          closesAt: range.close,
          opensAt: null,
        };
      }
    }
  }

  if (!todayRanges) {
    return {
      isOpen: null,
      localTimeLabel: timeLabel,
      todayHoursLabel: hours.summary ?? null,
      closesAt: null,
      opensAt: null,
    };
  }

  if (todayRanges.length === 0) {
    return {
      isOpen: false,
      localTimeLabel: timeLabel,
      todayHoursLabel: null,
      closesAt: null,
      opensAt: null,
    };
  }

  // 2. Check today's ranges (both standard and overnight e.g. 20:00–02:00)
  for (const range of todayRanges) {
    const openMin = parseMinutes(range.open);
    const closeMin = parseMinutes(range.close);
    if (closeMin >= openMin) {
      if (minutesNow >= openMin && minutesNow < closeMin) {
        return {
          isOpen: true,
          localTimeLabel: timeLabel,
          todayHoursLabel,
          closesAt: range.close,
          opensAt: null,
        };
      }
    } else if (minutesNow >= openMin) {
      // Overnight schedule starting today and ending past midnight
      return {
        isOpen: true,
        localTimeLabel: timeLabel,
        todayHoursLabel,
        closesAt: range.close,
        opensAt: null,
      };
    }
  }

  const upcoming = todayRanges
    .filter((r) => parseMinutes(r.open) > minutesNow)
    .sort((a, b) => parseMinutes(a.open) - parseMinutes(b.open))[0];

  return {
    isOpen: false,
    localTimeLabel: timeLabel,
    todayHoursLabel,
    closesAt: null,
    opensAt: upcoming?.open ?? null,
  };
}

export function getDaysSince(isoString: string | null, now: Date = new Date()): number | null {
  if (!isoString) return null;
  const ts = Date.parse(isoString);
  if (Number.isNaN(ts)) return null;
  return Math.max(0, Math.floor((now.getTime() - ts) / (1000 * 60 * 60 * 24)));
}

export function computeFreshness(
  lastVerifiedAt: string | null,
  now: Date = new Date()
): FreshnessLevel {
  const days = getDaysSince(lastVerifiedAt, now);
  if (days === null) return 'unknown';
  if (days <= 14) return 'fresh';
  if (days <= 60) return 'recent';
  if (days <= 180) return 'aging';
  return 'stale';
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatDistance(km: number): string {
  if (km < 1) {
    return `${Math.max(10, Math.round((km * 1000) / 10) * 10)} m`;
  }
  if (km < 10) {
    return `${km.toFixed(1)} km`;
  }
  return `${Math.round(km)} km`;
}

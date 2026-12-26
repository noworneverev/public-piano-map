import { fromCompactBasePiano, type CompactBasePiano } from '../../shared/compact';
import type {
  IssueTag,
  Piano,
  PianoCheckin,
  PianoEditableFields,
  PianoPhoto,
  PianoRevision,
  PianoStatus,
} from '../../shared/types';

const TOKEN_STORAGE_KEY = 'ppm_anon_token';
const NICKNAME_STORAGE_KEY = 'ppm_editor_nickname';

export const API_BASE = ((import.meta.env.VITE_API_BASE as string | undefined) ?? '').replace(
  /\/+$/,
  ''
);

export function apiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE}${normalized}`;
}

export function resolveMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^(https?:|blob:|data:)/i.test(url)) return url;
  if (url.startsWith('/api/')) return apiUrl(url);
  return url;
}

function baseAssetUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const cleanRel = relativePath.replace(/^\/+/, '');
  return `${cleanBase}${cleanRel}`;
}

export function getAnonymousToken(): string {
  if (typeof window === 'undefined') return 'ssr-anon-token';
  let token = window.localStorage.getItem(TOKEN_STORAGE_KEY);
  if (!token) {
    token = `ppm-${crypto.randomUUID().replace(/-/g, '')}`;
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  }
  return token;
}

export function getSavedNickname(): string {
  if (typeof window === 'undefined') return '';
  return window.localStorage.getItem(NICKNAME_STORAGE_KEY) ?? '';
}

export async function fetchAllPianos(): Promise<{
  version: string;
  pianos: Piano[];
  deltaOffline: boolean;
}> {
  const [baseSettled, deltaSettled] = await Promise.allSettled([
    fetch(baseAssetUrl('data/pianos-base.json'), { headers: { Accept: 'application/json' } }),
    fetch(apiUrl('/api/pianos/delta'), { headers: { Accept: 'application/json' } }),
  ]);

  const baseRes = baseSettled.status === 'fulfilled' ? baseSettled.value : null;
  const deltaRes = deltaSettled.status === 'fulfilled' ? deltaSettled.value : null;

  if (!baseRes?.ok && !deltaRes?.ok) {
    throw new Error(
      `Failed to fetch pianos (${baseRes?.status ?? 'net'}/${deltaRes?.status ?? 'net'})`
    );
  }

  const merged = new Map<string, Piano>();

  if (baseRes?.ok) {
    const baseJson = (await baseRes.json()) as { pianos?: CompactBasePiano[] };
    for (const c of baseJson.pianos ?? []) {
      const p = fromCompactBasePiano(c);
      merged.set(p.id, p);
    }
  }

  let version = '1';
  let deltaOffline = true;
  if (deltaRes?.ok) {
    try {
      const deltaJson = (await deltaRes.json()) as { version?: string; pianos?: Piano[] };
      version = deltaJson.version ?? '1';
      deltaOffline = version === 'offline';
      for (const p of deltaJson.pianos ?? []) {
        merged.set(p.id, p);
      }
    } catch {
      deltaOffline = true;
    }
  }

  return {
    version,
    pianos: Array.from(merged.values()),
    deltaOffline,
  };
}

export async function fetchPianoRevisions(pianoId: string): Promise<PianoRevision[]> {
  const res = await fetch(apiUrl(`/api/pianos/${encodeURIComponent(pianoId)}/revisions`));
  if (!res.ok) {
    throw new Error('Failed to load revision history');
  }
  const data = (await res.json()) as { revisions: PianoRevision[] };
  return data.revisions;
}

export async function createPianoApi(
  payload: PianoEditableFields & { editorName?: string; summary?: string }
): Promise<Piano> {
  const res = await fetch(apiUrl('/api/pianos'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...payload,
      clientToken: getAnonymousToken(),
    }),
  });
  const data = (await res.json()) as { piano?: Piano; error?: string };
  if (!res.ok || !data.piano) {
    throw new Error(data.error ?? 'Failed to add piano');
  }
  return data.piano;
}

export async function updatePianoApi(
  id: string,
  payload: Partial<PianoEditableFields> & {
    editorName?: string;
    summary?: string;
    expectedVersion?: number;
  }
): Promise<Piano> {
  const res = await fetch(apiUrl(`/api/pianos/${encodeURIComponent(id)}`), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...payload,
      clientToken: getAnonymousToken(),
    }),
  });
  const data = (await res.json()) as { piano?: Piano; error?: string };
  if (!res.ok || !data.piano) {
    throw new Error(data.error ?? 'Failed to save changes');
  }
  return data.piano;
}

export async function verifyPianoApi(
  id: string,
  payload: {
    status?: PianoStatus;
    conditionRating?: number | null;
    conditionNotes?: string | null;
    issueTags?: IssueTag[];
    editorName?: string;
    summary?: string;
  }
): Promise<Piano> {
  const res = await fetch(apiUrl(`/api/pianos/${encodeURIComponent(id)}/verify`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...payload,
      clientToken: getAnonymousToken(),
    }),
  });
  const data = (await res.json()) as { piano?: Piano; error?: string };
  if (!res.ok || !data.piano) {
    throw new Error(data.error ?? 'Could not submit verification');
  }
  return data.piano;
}

export async function revertPianoApi(
  id: string,
  revisionId: string,
  editorName?: string
): Promise<Piano> {
  const res = await fetch(apiUrl(`/api/pianos/${encodeURIComponent(id)}/revert`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      revisionId,
      editorName,
      clientToken: getAnonymousToken(),
    }),
  });
  const data = (await res.json()) as { piano?: Piano; error?: string };
  if (!res.ok || !data.piano) {
    throw new Error(data.error ?? 'Could not revert revision');
  }
  return data.piano;
}

export interface ReverseGeocodeResult {
  ok: boolean;
  suggestedName?: string;
  address?: string;
  countryCode?: string;
  country?: string;
  city?: string;
  district?: string | null;
  timezone?: string;
}

export async function reverseGeocode(lat: number, lng: number): Promise<ReverseGeocodeResult> {
  const res = await fetch(apiUrl(`/api/geocode/reverse?lat=${lat}&lng=${lng}`));
  if (!res.ok) return { ok: false };
  return (await res.json()) as ReverseGeocodeResult;
}

async function decodeImageSource(
  file: File
): Promise<{ source: CanvasImageSource; width: number; height: number; cleanup: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback to HTMLImageElement for Safari / edge-case image encodings
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Unsupported image format (try JPG, PNG, or WebP)'));
      el.src = url;
    });
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      cleanup: () => URL.revokeObjectURL(url),
    };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

/**
 * Compress any user photo (even 12MB phone photos) directly in the browser to
 * crisp WebP/JPEG (~45-120 KB, max 1080px) before uploading to D1.
 */
export async function compressImageFile(file: File): Promise<Blob> {
  const decoded = await decodeImageSource(file);
  try {
    const maxEdge = 1080;
    const scale = Math.min(1, maxEdge / Math.max(decoded.width, decoded.height));
    const width = Math.max(1, Math.round(decoded.width * scale));
    const height = Math.max(1, Math.round(decoded.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(decoded.source, 0, 0, width, height);

    const tryEncode = (type: string, quality: number) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), type, quality));

    for (const [mime, q] of [
      ['image/webp', 0.8],
      ['image/webp', 0.62],
      ['image/jpeg', 0.78],
      ['image/jpeg', 0.6],
    ] as const) {
      const blob = await tryEncode(mime, q);
      if (blob && blob.size > 0 && blob.size <= 320 * 1024) {
        return blob;
      }
    }

    const fallback = await tryEncode('image/jpeg', 0.5);
    if (!fallback) throw new Error('Could not compress image');
    return fallback;
  } finally {
    decoded.cleanup();
  }
}

export async function fetchPianoPhotos(pianoId: string): Promise<PianoPhoto[]> {
  const res = await fetch(apiUrl(`/api/pianos/${encodeURIComponent(pianoId)}/photos`));
  if (!res.ok) return [];
  const data = (await res.json()) as { photos?: PianoPhoto[] };
  return (data.photos ?? []).map((p) => ({
    ...p,
    url: resolveMediaUrl(p.url) ?? p.url,
  }));
}

export async function uploadPianoPhotoApi(
  pianoId: string,
  file: File,
  caption?: string
): Promise<{ photo: PianoPhoto; piano: Piano }> {
  const compressed = await compressImageFile(file);
  const ext = compressed.type === 'image/webp' ? 'webp' : 'jpg';
  const fd = new FormData();
  fd.append('file', new File([compressed], `piano.${ext}`, { type: compressed.type }));
  fd.append('clientToken', getAnonymousToken());
  const nickname = getSavedNickname();
  if (nickname) fd.append('uploaderName', nickname);
  if (caption?.trim()) fd.append('caption', caption.trim());

  const res = await fetch(apiUrl(`/api/pianos/${encodeURIComponent(pianoId)}/photos`), {
    method: 'POST',
    body: fd,
  });
  const data = (await res.json()) as { photo?: PianoPhoto; piano?: Piano; error?: string };
  if (!res.ok || !data.photo || !data.piano) {
    throw new Error(data.error ?? 'Upload failed');
  }
  return {
    photo: { ...data.photo, url: resolveMediaUrl(data.photo.url) ?? data.photo.url },
    piano: data.piano,
  };
}

export async function fetchPianoCheckins(pianoId: string): Promise<PianoCheckin[]> {
  const res = await fetch(apiUrl(`/api/pianos/${encodeURIComponent(pianoId)}/checkins`));
  if (!res.ok) return [];
  const data = (await res.json()) as { checkins?: PianoCheckin[] };
  return data.checkins ?? [];
}

export async function createCheckinApi(
  pianoId: string,
  payload: {
    piecePlayed?: string | null;
    note?: string | null;
    playedAt?: string;
    displayName?: string;
  },
  idToken?: string | null
): Promise<{ checkin: PianoCheckin; piano: Piano }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (idToken) headers.Authorization = `Bearer ${idToken}`;

  const res = await fetch(apiUrl(`/api/pianos/${encodeURIComponent(pianoId)}/checkins`), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      ...payload,
      clientToken: getAnonymousToken(),
    }),
  });
  const data = (await res.json()) as {
    checkin?: PianoCheckin;
    piano?: Piano;
    error?: string;
  };
  if (!res.ok || !data.checkin || !data.piano) {
    throw new Error(data.error ?? 'Check-in failed');
  }
  return { checkin: data.checkin, piano: data.piano };
}

export async function fetchMyCheckinsApi(idToken: string): Promise<PianoCheckin[]> {
  const res = await fetch(apiUrl('/api/me/checkins'), {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!res.ok) throw new Error('Failed to load passport');
  const data = (await res.json()) as { checkins?: PianoCheckin[] };
  return data.checkins ?? [];
}

export async function syncLocalCheckinsApi(
  idToken: string,
  localItems: PianoCheckin[]
): Promise<{ mergedCount: number; checkins: PianoCheckin[] }> {
  const res = await fetch(apiUrl('/api/me/checkins/sync'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      items: localItems.map((c) => ({
        id: c.id,
        pianoId: c.pianoId,
        piecePlayed: c.piecePlayed,
        note: c.note,
        playedAt: c.playedAt,
      })),
      clientToken: getAnonymousToken(),
    }),
  });
  if (!res.ok) throw new Error('Failed to sync local check-ins');
  return (await res.json()) as { mergedCount: number; checkins: PianoCheckin[] };
}

export async function deleteMyCheckinApi(idToken: string, checkinId: string): Promise<void> {
  const res = await fetch(apiUrl(`/api/me/checkins/${encodeURIComponent(checkinId)}`), {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!res.ok) throw new Error('Failed to remove check-in');
}

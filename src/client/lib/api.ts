import { fromCompactBasePiano, type CompactBasePiano } from '../../shared/compact';
import type { Piano, PianoEditableFields, PianoRevision, PianoStatus, IssueTag } from '../../shared/types';

const TOKEN_STORAGE_KEY = 'ppm_anon_token';
const NICKNAME_STORAGE_KEY = 'ppm_editor_nickname';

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

export function saveNickname(name: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = name.trim();
  if (trimmed) {
    window.localStorage.setItem(NICKNAME_STORAGE_KEY, trimmed);
  } else {
    window.localStorage.removeItem(NICKNAME_STORAGE_KEY);
  }
}

export async function fetchAllPianos(): Promise<{ version: string; pianos: Piano[] }> {
  const [baseRes, deltaRes] = await Promise.all([
    fetch('/data/pianos-base.json', { headers: { Accept: 'application/json' } }),
    fetch('/api/pianos/delta', { headers: { Accept: 'application/json' } }),
  ]);

  if (!baseRes.ok && !deltaRes.ok) {
    throw new Error(`Failed to fetch pianos (${baseRes.status}/${deltaRes.status})`);
  }

  const merged = new Map<string, Piano>();

  if (baseRes.ok) {
    const baseJson = (await baseRes.json()) as { pianos?: CompactBasePiano[] };
    for (const c of baseJson.pianos ?? []) {
      const p = fromCompactBasePiano(c);
      merged.set(p.id, p);
    }
  }

  let version = '1';
  if (deltaRes.ok) {
    const deltaJson = (await deltaRes.json()) as { version?: string; pianos?: Piano[] };
    version = deltaJson.version ?? '1';
    // D1 community creations & edits override static baseline entries
    for (const p of deltaJson.pianos ?? []) {
      merged.set(p.id, p);
    }
  }

  return {
    version,
    pianos: Array.from(merged.values()),
  };
}

export async function fetchPianoRevisions(pianoId: string): Promise<PianoRevision[]> {
  const res = await fetch(`/api/pianos/${encodeURIComponent(pianoId)}/revisions`);
  if (!res.ok) {
    throw new Error('Failed to load revision history');
  }
  const data = (await res.json()) as { revisions: PianoRevision[] };
  return data.revisions;
}

export async function createPianoApi(
  payload: PianoEditableFields & { editorName?: string; summary?: string }
): Promise<Piano> {
  const res = await fetch('/api/pianos', {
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
  const res = await fetch(`/api/pianos/${encodeURIComponent(id)}`, {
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
  const res = await fetch(`/api/pianos/${encodeURIComponent(id)}/verify`, {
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
  const res = await fetch(`/api/pianos/${encodeURIComponent(id)}/revert`, {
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
  const res = await fetch(`/api/geocode/reverse?lat=${lat}&lng=${lng}`);
  if (!res.ok) return { ok: false };
  return (await res.json()) as ReverseGeocodeResult;
}

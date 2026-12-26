import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AuthUser, Piano, PianoCheckin } from '../../shared/types';
import {
  createCheckinApi,
  deleteMyCheckinApi,
  fetchMyCheckinsApi,
  syncLocalCheckinsApi,
} from './api';
import {
  getCurrentIdToken,
  signInWithGoogle,
  signOutGoogle,
  subscribeAuth,
} from './firebase';

const LOCAL_CHECKINS_KEY = 'ppm_local_checkins_v1';
const CLOUD_CACHE_KEY = 'ppm_cloud_checkins_cache_v1';

function readJsonArray(key: string): PianoCheckin[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PianoCheckin[]) : [];
  } catch {
    return [];
  }
}

function writeJsonArray(key: string, items: PianoCheckin[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore storage quota issues
  }
}

function mergeCheckinLists(cloud: PianoCheckin[], pendingLocal: PianoCheckin[]): PianoCheckin[] {
  const seen = new Set(cloud.map((c) => c.id));
  const merged = [...cloud];
  for (const item of pendingLocal) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged.sort((a, b) => Date.parse(b.playedAt) - Date.parse(a.playedAt));
}

export function usePassport(onPianoUpdated: (piano: Piano) => void) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [checkins, setCheckins] = useState<PianoCheckin[]>(() => readJsonArray(LOCAL_CHECKINS_KEY));

  // Pending optimistic deletes that can be undone within 5 seconds before hitting D1
  const pendingDeletesRef = useRef<
    Map<string, { item: PianoCheckin; timer: number }>
  >(new Map());

  const syncWithCloud = useCallback(async (activeUser: AuthUser | null) => {
    if (!activeUser) return;
    const token = await getCurrentIdToken();
    if (!token) return;

    const pendingLocal = readJsonArray(LOCAL_CHECKINS_KEY);
    if (pendingLocal.length > 0) {
      const synced = await syncLocalCheckinsApi(token, pendingLocal);
      writeJsonArray(CLOUD_CACHE_KEY, synced.checkins);
      writeJsonArray(LOCAL_CHECKINS_KEY, []);
      setCheckins(synced.checkins);
    } else {
      const cloud = await fetchMyCheckinsApi(token);
      writeJsonArray(CLOUD_CACHE_KEY, cloud);
      setCheckins(cloud);
    }
  }, []);

  // Subscribe to Firebase Auth & hydrate cached cloud Passport seamlessly even when offline
  useEffect(() => {
    let active = true;
    const unsub = subscribeAuth(async (nextUser) => {
      if (!active) return;
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setCheckins(readJsonArray(LOCAL_CHECKINS_KEY));
        return;
      }

      // Immediately show cached cloud + any offline pending check-ins before network returns
      const cachedCloud = readJsonArray(CLOUD_CACHE_KEY);
      const pendingLocal = readJsonArray(LOCAL_CHECKINS_KEY);
      if (cachedCloud.length > 0 || pendingLocal.length > 0) {
        setCheckins(mergeCheckinLists(cachedCloud, pendingLocal));
      }

      try {
        await syncWithCloud(nextUser);
      } catch {
        // Offline fallback: preserve cached cloud + local pending check-ins until online
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }, [syncWithCloud]);

  // Auto-flush offline pending check-ins as soon as device reconnects (e.g., exiting subway)
  useEffect(() => {
    if (!user) return;
    const onOnline = () => {
      const pending = readJsonArray(LOCAL_CHECKINS_KEY);
      if (pending.length > 0) {
        void syncWithCloud(user).catch(() => undefined);
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [user, syncWithCloud]);

  // Flush any pending delete timers cleanly on unmount
  useEffect(() => {
    const map = pendingDeletesRef.current;
    return () => {
      for (const entry of map.values()) {
        window.clearTimeout(entry.timer);
      }
      map.clear();
    };
  }, []);

  const playedPianoIds = useMemo(() => {
    const set = new Set<string>();
    for (const c of checkins) set.add(c.pianoId);
    return set;
  }, [checkins]);

  const handleSignIn = useCallback(async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOutGoogle();
    writeJsonArray(CLOUD_CACHE_KEY, []);
    setCheckins(readJsonArray(LOCAL_CHECKINS_KEY));
  }, []);

  const checkInAtPiano = useCallback(
    async (
      pianoId: string,
      opts: { piecePlayed?: string; note?: string } = {}
    ): Promise<PianoCheckin> => {
      const now = new Date().toISOString();
      const token = user ? await getCurrentIdToken() : null;

      try {
        const { checkin, piano } = await createCheckinApi(
          pianoId,
          {
            piecePlayed: opts.piecePlayed?.trim() || null,
            note: opts.note?.trim() || null,
            playedAt: now,
          },
          token
        );

        onPianoUpdated(piano);

        if (user) {
          setCheckins((prev) => {
            const next = [checkin, ...prev];
            writeJsonArray(CLOUD_CACHE_KEY, next.filter((c) => c.synced !== false));
            return next;
          });
        } else {
          setCheckins((prev) => {
            const next = [{ ...checkin, synced: false }, ...prev];
            writeJsonArray(LOCAL_CHECKINS_KEY, next);
            return next;
          });
        }
        return checkin;
      } catch (err) {
        // Offline fallback: record locally even if logged in; auto-flushed on reconnect
        if (!navigator.onLine) {
          const localItem: PianoCheckin = {
            id: `local-${crypto.randomUUID().slice(0, 10)}`,
            pianoId,
            userUid: user?.uid ?? null,
            displayName: user?.displayName ?? 'Pianist',
            userPhotoUrl: user?.photoUrl ?? null,
            piecePlayed: opts.piecePlayed?.trim() || null,
            note: opts.note?.trim() || null,
            playedAt: now,
            createdAt: now,
            synced: false,
          };
          const existingLocal = readJsonArray(LOCAL_CHECKINS_KEY);
          writeJsonArray(LOCAL_CHECKINS_KEY, [localItem, ...existingLocal]);
          setCheckins((prev) => [localItem, ...prev]);
          return localItem;
        }
        throw err;
      }
    },
    [user, onPianoUpdated]
  );

  // Optimistic delete with 5-second Undo window before permanent D1 / local removal
  const deleteCheckin = useCallback(
    (checkinId: string): (() => void) | null => {
      const target = checkins.find((c) => c.id === checkinId);
      if (!target) return null;

      setCheckins((prev) => prev.filter((c) => c.id !== checkinId));

      const commitDelete = async () => {
        pendingDeletesRef.current.delete(checkinId);
        if (user && !checkinId.startsWith('local-')) {
          const cached = readJsonArray(CLOUD_CACHE_KEY).filter((c) => c.id !== checkinId);
          writeJsonArray(CLOUD_CACHE_KEY, cached);
          try {
            const token = await getCurrentIdToken();
            if (token) await deleteMyCheckinApi(token, checkinId);
          } catch {
            // Non-fatal if offline
          }
        } else {
          const nextLocal = readJsonArray(LOCAL_CHECKINS_KEY).filter((c) => c.id !== checkinId);
          writeJsonArray(LOCAL_CHECKINS_KEY, nextLocal);
        }
      };

      const timer = window.setTimeout(() => {
        void commitDelete();
      }, 5000);

      pendingDeletesRef.current.set(checkinId, { item: target, timer });

      return () => {
        const pending = pendingDeletesRef.current.get(checkinId);
        if (!pending) return;
        window.clearTimeout(pending.timer);
        pendingDeletesRef.current.delete(checkinId);
        setCheckins((prev) => mergeCheckinLists(prev, [pending.item]));
      };
    },
    [checkins, user]
  );

  // Export Passport check-ins as portable JSON backup (works with or without Google login)
  const exportBackupJson = useCallback(() => {
    const payload = {
      format: 'public-piano-map-passport-v1',
      exportedAt: new Date().toISOString(),
      count: checkins.length,
      checkins: checkins.map((c) => ({
        id: c.id,
        pianoId: c.pianoId,
        piecePlayed: c.piecePlayed,
        note: c.note,
        playedAt: c.playedAt,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `piano-passport-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  }, [checkins]);

  // Import Passport JSON backup cleanly with deduplication (and auto-sync if signed in)
  const importBackupJson = useCallback(
    async (rawText: string): Promise<number> => {
      const parsed = JSON.parse(rawText) as {
        checkins?: Array<{
          id?: string;
          pianoId?: string;
          piecePlayed?: string | null;
          note?: string | null;
          playedAt?: string;
        }>;
      };
      const arr = Array.isArray(parsed) ? parsed : parsed?.checkins;
      if (!Array.isArray(arr)) throw new Error('Invalid backup file');

      const existingKeys = new Set(
        checkins.map((c) => `${c.pianoId}|${c.playedAt.slice(0, 10)}`)
      );
      const additions: PianoCheckin[] = [];
      for (const raw of arr.slice(0, 500)) {
        if (!raw || typeof raw.pianoId !== 'string' || raw.pianoId.length < 2) continue;
        const playedAt =
          typeof raw.playedAt === 'string' && !Number.isNaN(Date.parse(raw.playedAt))
            ? raw.playedAt
            : new Date().toISOString();
        const key = `${raw.pianoId}|${playedAt.slice(0, 10)}`;
        if (existingKeys.has(key)) continue;
        existingKeys.add(key);

        additions.push({
          id: `local-${crypto.randomUUID().slice(0, 10)}`,
          pianoId: raw.pianoId,
          userUid: user?.uid ?? null,
          displayName: user?.displayName ?? 'Pianist',
          userPhotoUrl: user?.photoUrl ?? null,
          piecePlayed:
            typeof raw.piecePlayed === 'string' ? raw.piecePlayed.trim().slice(0, 120) || null : null,
          note: typeof raw.note === 'string' ? raw.note.trim().slice(0, 240) || null : null,
          playedAt,
          createdAt: playedAt,
          synced: false,
        });
      }

      if (additions.length === 0) return 0;

      const nextLocal = mergeCheckinLists(readJsonArray(LOCAL_CHECKINS_KEY), additions);
      writeJsonArray(LOCAL_CHECKINS_KEY, nextLocal);
      setCheckins((prev) => mergeCheckinLists(prev, additions));

      if (user) {
        try {
          await syncWithCloud(user);
        } catch {
          // Will sync automatically on next online reconnect
        }
      }
      return additions.length;
    },
    [checkins, user, syncWithCloud]
  );

  return {
    user,
    authReady,
    signingIn,
    checkins,
    playedPianoIds,
    signInWithGoogle: handleSignIn,
    signOut: handleSignOut,
    checkInAtPiano,
    deleteCheckin,
    exportBackupJson,
    importBackupJson,
  };
}

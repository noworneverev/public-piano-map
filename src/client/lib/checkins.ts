import { useCallback, useEffect, useMemo, useState } from 'react';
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

function readLocalCheckins(): PianoCheckin[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_CHECKINS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PianoCheckin[]) : [];
  } catch {
    return [];
  }
}

function writeLocalCheckins(items: PianoCheckin[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_CHECKINS_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota issues
  }
}

export function usePassport(onPianoUpdated: (piano: Piano) => void) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [checkins, setCheckins] = useState<PianoCheckin[]>(() => readLocalCheckins());

  // Subscribe to Firebase Google Auth and seamlessly merge local check-ins into D1 cloud Passport
  useEffect(() => {
    let active = true;
    const unsub = subscribeAuth(async (nextUser) => {
      if (!active) return;
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setCheckins(readLocalCheckins());
        return;
      }

      const token = await getCurrentIdToken();
      if (!token || !active) return;

      try {
        const local = readLocalCheckins();
        if (local.length > 0) {
          const synced = await syncLocalCheckinsApi(token, local);
          if (!active) return;
          setCheckins(synced.checkins);
          writeLocalCheckins([]); // Safely merged to cloud D1
        } else {
          const cloud = await fetchMyCheckinsApi(token);
          if (!active) return;
          setCheckins(cloud);
        }
      } catch {
        // Offline fallback: preserve local check-ins until online
      }
    });

    return () => {
      active = false;
      unsub();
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
    setCheckins(readLocalCheckins());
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
          setCheckins((prev) => [checkin, ...prev]);
        } else {
          setCheckins((prev) => {
            const next = [{ ...checkin, synced: false }, ...prev];
            writeLocalCheckins(next);
            return next;
          });
        }
        return checkin;
      } catch (err) {
        // Offline fallback: still record locally if disconnected in subway/MRT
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
          setCheckins((prev) => {
            const next = [localItem, ...prev];
            writeLocalCheckins(next);
            return next;
          });
          return localItem;
        }
        throw err;
      }
    },
    [user, onPianoUpdated]
  );

  const deleteCheckin = useCallback(
    async (checkinId: string) => {
      if (user && !checkinId.startsWith('local-')) {
        const token = await getCurrentIdToken();
        if (token) {
          await deleteMyCheckinApi(token, checkinId);
        }
        setCheckins((prev) => prev.filter((c) => c.id !== checkinId));
      } else {
        setCheckins((prev) => {
          const next = prev.filter((c) => c.id !== checkinId);
          writeLocalCheckins(next);
          return next;
        });
      }
    },
    [user]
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
  };
}

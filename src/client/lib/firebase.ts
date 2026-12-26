import type { FirebaseApp } from 'firebase/app';
import type { Auth, User } from 'firebase/auth';
import type { AuthUser } from '../../shared/types';

// Public Firebase Web Client config (safe for frontend; backend verifies RS256 ID Tokens)
const firebaseConfig = {
  apiKey:
    (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined) ||
    'AIzaSyB2C2gS6YH5dOosveFBOt0439Il15dUaec',
  authDomain:
    (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined) ||
    'public-piano-map.firebaseapp.com',
  projectId:
    (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined) ||
    'public-piano-map',
  appId:
    (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined) ||
    '1:930197925318:web:e34d0514167d17120f96c7',
};

const AUTH_HINT_KEY = 'ppm_auth_hint_v1';
const REDIRECT_PENDING_KEY = 'ppm_auth_redirect_v1';

type AuthListener = (user: AuthUser | null) => void;
const listeners = new Set<AuthListener>();

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let authLoadPromise: Promise<Auth | null> | null = null;
let authSubscribed = false;
let latestUser: AuthUser | null = null;

function setAuthHint(active: boolean) {
  if (typeof window === 'undefined') return;
  try {
    if (active) window.localStorage.setItem(AUTH_HINT_KEY, '1');
    else window.localStorage.removeItem(AUTH_HINT_KEY);
  } catch {
    // ignore storage quota errors
  }
}

function hasAuthHint(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      window.localStorage.getItem(AUTH_HINT_KEY) === '1' ||
      window.sessionStorage.getItem(REDIRECT_PENDING_KEY) === '1'
    );
  } catch {
    return false;
  }
}

export function mapFirebaseUser(user: User | null): AuthUser | null {
  if (!user) return null;
  return {
    uid: user.uid,
    email: user.email ?? null,
    displayName: user.displayName?.trim() || user.email?.split('@')[0] || 'Pianist',
    photoUrl: user.photoURL ?? null,
  };
}

function notifyListeners(nextUser: AuthUser | null) {
  latestUser = nextUser;
  for (const cb of listeners) cb(nextUser);
}

/**
 * Dynamically loads Firebase Auth SDK only when needed (returning signed-in user or user clicks Sign In),
 * keeping ~250 KB of Firebase Auth completely out of the initial page bundle for casual map visitors!
 */
async function loadFirebaseAuth(): Promise<Auth | null> {
  if (typeof window === 'undefined') return null;
  if (authInstance) return authInstance;
  if (authLoadPromise) return authLoadPromise;

  authLoadPromise = (async () => {
    const [{ initializeApp, getApps }, authMod] = await Promise.all([
      import('firebase/app'),
      import('firebase/auth'),
    ]);
    appInstance = getApps()[0] ?? initializeApp(firebaseConfig);
    authInstance = authMod.getAuth(appInstance);

    if (!authSubscribed) {
      authSubscribed = true;
      authMod.onAuthStateChanged(authInstance, (fbUser) => {
        const mapped = mapFirebaseUser(fbUser);
        setAuthHint(Boolean(mapped));
        notifyListeners(mapped);
      });

      // Handle returning iOS PWA / Safari redirect auth cleanly
      try {
        if (window.sessionStorage.getItem(REDIRECT_PENDING_KEY) === '1') {
          window.sessionStorage.removeItem(REDIRECT_PENDING_KEY);
          const redir = await authMod.getRedirectResult(authInstance);
          if (redir?.user) {
            const mapped = mapFirebaseUser(redir.user);
            setAuthHint(true);
            notifyListeners(mapped);
          }
        }
      } catch {
        // Non-fatal; user remains in local-first mode
      }
    }

    return authInstance;
  })();

  return authLoadPromise;
}

export function subscribeAuth(cb: AuthListener): () => void {
  listeners.add(cb);

  if (authInstance) {
    cb(latestUser);
  } else if (hasAuthHint()) {
    // Returning authenticated user — load Firebase Auth seamlessly in the background
    void loadFirebaseAuth();
  } else {
    // First-time / anonymous visitor: stay instant with zero Firebase SDK download!
    cb(null);
  }

  return () => {
    listeners.delete(cb);
  };
}

export async function getCurrentIdToken(forceRefresh = false): Promise<string | null> {
  if (!authInstance && !hasAuthHint()) return null;
  const auth = await loadFirebaseAuth();
  if (!auth?.currentUser) return null;
  try {
    return await auth.currentUser.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

export async function signInWithGoogle(): Promise<AuthUser | null> {
  const auth = await loadFirebaseAuth();
  if (!auth) return null;

  const { GoogleAuthProvider, signInWithPopup, signInWithRedirect } = await import(
    'firebase/auth'
  );
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  try {
    const result = await signInWithPopup(auth, provider);
    const mapped = mapFirebaseUser(result.user);
    setAuthHint(Boolean(mapped));
    return mapped;
  } catch (err) {
    const code = (err as { code?: string })?.code ?? '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      try {
        window.sessionStorage.setItem(REDIRECT_PENDING_KEY, '1');
      } catch {
        // ignore
      }
      await signInWithRedirect(auth, provider);
      return null;
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return null;
    }
    throw err;
  }
}

export async function signOutGoogle(): Promise<void> {
  setAuthHint(false);
  if (!authInstance) {
    notifyListeners(null);
    return;
  }
  const { signOut } = await import('firebase/auth');
  await signOut(authInstance);
}

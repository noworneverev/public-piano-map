import { lazy, Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import type { Locale, Piano, PianoType, SearchFilters, ThemeMode, UiStyle } from '../shared/types';
import {
  ChevronIcon,
  DownloadIcon,
  GitHubIcon,
  MoonIcon,
  PassportIcon,
  PlusIcon,
  SunIcon,
} from './components/Icons';
import { PassportView } from './components/PassportView';
import { PianoDetail } from './components/PianoDetail';
import { PianoList } from './components/PianoList';
import { PianoMap, type MapCameraCommand } from './components/PianoMap';
import { SearchBar } from './components/SearchBar';
import { StylePicker } from './components/StylePicker';
import { apiUrl, fetchAllPianos } from './lib/api';
import { usePassport } from './lib/checkins';
import { DICTIONARIES, detectInitialLocale } from './lib/i18n';
import { usePwaStatus } from './lib/pwa';
import {
  filterAndRankPianos,
  filterScoredByBounds,
  type MapBoundsBox,
  type PlaceSuggestion,
} from './lib/search';

const PianoEditor = lazy(() =>
  import('./components/PianoEditor').then((m) => ({ default: m.PianoEditor }))
);
const PassportBookletModal = lazy(() =>
  import('./components/PassportBookletModal').then((m) => ({ default: m.PassportBookletModal }))
);

interface ToastState {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

const DEFAULT_FILTERS: SearchFilters = {
  query: '',
  openNow: false,
  pianoTypes: [],
  indoorOnly: false,
  freeAccessOnly: false,
  verifiedRecentOnly: false,
  goodConditionOnly: false,
  allowsEnsemble: false,
  allowsFilming: false,
  playedOnly: false,
  includeRemoved: false,
  sortBy: 'relevance',
  withinBounds: true,
};

const QUICK_REGIONS = [
  { label: 'Taipei', labelZh: '台北', labelJa: '台北', lat: 25.041, lng: 121.535, zoom: 11.4 },
  { label: 'Tokyo', labelZh: '東京', labelJa: '東京', lat: 35.676, lng: 139.725, zoom: 11.0 },
  { label: 'Kansai', labelZh: '關西', labelJa: '関西', lat: 34.81, lng: 135.55, zoom: 9.8 },
  { label: 'Paris', labelZh: '巴黎', labelJa: 'パリ', lat: 48.856, lng: 2.352, zoom: 11.5 },
  { label: 'London', labelZh: '倫敦', labelJa: 'ロンドン', lat: 51.518, lng: -0.095, zoom: 11.2 },
  { label: 'NYC', labelZh: '紐約', labelJa: 'NY', lat: 40.735, lng: -73.995, zoom: 11.5 },
];

function getInitialCamera(locale: Locale): { lat: number; lng: number; zoom: number } {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const lat = Number(params.get('lat'));
    const lng = Number(params.get('lng'));
    const z = Number(params.get('z'));
    if (!Number.isNaN(lat) && !Number.isNaN(lng) && params.has('lat') && params.has('lng')) {
      return { lat, lng, zoom: !Number.isNaN(z) && z >= 2 ? z : 11 };
    }
  }
  if (locale === 'ja') return { lat: 35.68, lng: 138.2, zoom: 5.2 };
  if (locale === 'zh-TW') return { lat: 29.8, lng: 129.6, zoom: 4.2 };
  return { lat: 34.5, lng: 24.0, zoom: 2.2 };
}

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  const saved = window.localStorage.getItem('ppm_theme');
  if (saved === 'dark' || saved === 'light') return saved;
  return 'light';
}

const VALID_UI_STYLES: UiStyle[] = ['editorial', 'cream-journal', 'marshmallow', 'grid-zine'];

const THEME_BAR_COLORS: Record<UiStyle, { light: string; dark: string }> = {
  editorial: { light: '#FCFBFA', dark: '#17181A' },
  'cream-journal': { light: '#FFFBF0', dark: '#231B15' },
  marshmallow: { light: '#FFFBFE', dark: '#1F1A2A' },
  'grid-zine': { light: '#FAF9F4', dark: '#151A22' },
};

function getInitialUiStyle(): UiStyle {
  if (typeof window === 'undefined') return 'editorial';
  const saved = window.localStorage.getItem('ppm_ui_style') as UiStyle | null;
  if (saved && VALID_UI_STYLES.includes(saved)) return saved;
  return 'editorial';
}

function readInitialSlug(): string | null {
  if (typeof window === 'undefined') return null;
  const pathMatch = window.location.pathname.match(/^\/p\/([^/]+)/);
  if (pathMatch) return decodeURIComponent(pathMatch[1]);
  return new URLSearchParams(window.location.search).get('p');
}

export function App() {
  const [locale, setLocale] = useState<Locale>(detectInitialLocale);
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [uiStyle, setUiStyle] = useState<UiStyle>(getInitialUiStyle);
  const t = DICTIONARIES[locale];
  const { isOnline, canInstall, promptInstall } = usePwaStatus();

  const [pianos, setPianos] = useState<Piano[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [filters, setFilters] = useState<SearchFilters>(() => {
    if (typeof window === 'undefined') return DEFAULT_FILTERS;
    const params = new URLSearchParams(window.location.search);
    const validTypes: PianoType[] = ['grand', 'upright', 'digital', 'other'];
    const rawTypes = (params.get('types') ?? '')
      .split(',')
      .filter((x): x is PianoType => validTypes.includes(x as PianoType));
    const rawSort = params.get('sort') as SearchFilters['sortBy'] | null;
    const validSorts: SearchFilters['sortBy'][] = [
      'relevance',
      'distance',
      'freshness',
      'condition',
      'verified',
    ];
    return {
      ...DEFAULT_FILTERS,
      query: params.get('q') ?? '',
      openNow: params.get('open') === '1',
      pianoTypes: rawTypes,
      freeAccessOnly: params.get('free') === '1',
      indoorOnly: params.get('indoor') === '1',
      sortBy: rawSort && validSorts.includes(rawSort) ? rawSort : 'relevance',
    };
  });

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [drawerMode, setDrawerMode] = useState<'browse' | 'edit' | 'create' | 'passport'>('browse');
  const [bookletOpen, setBookletOpen] = useState(false);
  const [desktopOpen, setDesktopOpen] = useState(true);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );
  const [mobileDetent, setMobileDetent] = useState<'peek' | 'half' | 'full'>('peek');
  const [sheetDragHeight, setSheetDragHeight] = useState<number | null>(null);
  const sheetDragRef = useRef<{ startY: number; startH: number; moved: boolean } | null>(null);

  const initialCameraRef = useRef(getInitialCamera(locale));
  const [bounds, setBounds] = useState<MapBoundsBox | null>(null);
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number }>({
    lat: initialCameraRef.current.lat,
    lng: initialCameraRef.current.lng,
  });
  const [mapZoom, setMapZoom] = useState(initialCameraRef.current.zoom);
  const [cameraCommand, setCameraCommand] = useState<MapCameraCommand | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [showAreaBtn, setShowAreaBtn] = useState(false);

  const [addCoords, setAddCoords] = useState<{ lat: number; lng: number }>({
    lat: initialCameraRef.current.lat,
    lng: initialCameraRef.current.lng,
  });
  const [editCoords, setEditCoords] = useState<{ lat: number; lng: number } | null>(null);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (msg: string, action?: { label: string; onClick: () => void; durationMs?: number }) => {
      setToast({
        message: msg,
        actionLabel: action?.label,
        onAction: action?.onClick,
      });
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(
        () => setToast(null),
        action?.durationMs ?? 2800
      );
    },
    []
  );

  const handlePianoUpdated = useCallback((updated: Piano) => {
    setPianos((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  }, []);

  const passport = usePassport(handlePianoUpdated);

  const handleGoogleSignIn = useCallback(async () => {
    try {
      await passport.signInWithGoogle();
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
      showToast((err as Error)?.message || t.signInFailed);
    }
  }, [passport.signInWithGoogle, showToast, t.signInFailed]);

  // Track viewport width for exact map crosshair / drawer alignment
  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Apply theme & UI style attributes to document root atomically (zero transition flicker!)
  const toggleTheme = useCallback(() => {
    document.documentElement.classList.add('theme-switching');
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        document.documentElement.classList.remove('theme-switching');
      });
    });
  }, []);

  const handleChangeUiStyle = useCallback((next: UiStyle) => {
    document.documentElement.classList.add('theme-switching');
    setUiStyle(next);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        document.documentElement.classList.remove('theme-switching');
      });
    });
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.style = uiStyle;
    window.localStorage.setItem('ppm_theme', theme);
    window.localStorage.setItem('ppm_ui_style', uiStyle);
    // Sync browser & PWA status-bar theme-color immediately with active style + Dark/Light mode
    const color = THEME_BAR_COLORS[uiStyle][theme];
    let dynamicMeta = document.querySelector('meta[name="theme-color"]:not([media])');
    if (!dynamicMeta) {
      dynamicMeta = document.createElement('meta');
      dynamicMeta.setAttribute('name', 'theme-color');
      document.head.appendChild(dynamicMeta);
    }
    dynamicMeta.setAttribute('content', color);
  }, [theme, uiStyle]);

  // Persist locale
  useEffect(() => {
    window.localStorage.setItem('ppm_locale', locale);
    document.documentElement.lang = locale;
  }, [locale]);

  // Load dataset on mount + honor deep-link /p/:slug (bulletproof against offline delta failure!)
  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchAllPianos()
      .then((data) => {
        if (!active) return;
        setPianos(data.pianos);
        if (data.deltaOffline && !navigator.onLine) {
          showToast(t.offlineDeltaNotice);
        }
        const deepSlug = readInitialSlug();
        if (deepSlug) {
          const found = data.pianos.find((p) => p.slug === deepSlug || p.id === deepSlug);
          if (found) {
            setSelectedId(found.id);
            setDesktopOpen(true);
            setMobileDetent('half');
            setCameraCommand({ id: Date.now(), lat: found.lat, lng: found.lng, zoom: 15 });
          }
        }
      })
      .catch((err) => {
        if (active) setLoadError((err as Error).message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pianoById = useMemo(() => {
    const map = new Map<string, Piano>();
    for (const p of pianos) map.set(p.id, p);
    return map;
  }, [pianos]);

  const selectedPiano = useMemo(
    () => (selectedId ? pianoById.get(selectedId) ?? null : null),
    [pianoById, selectedId]
  );

  // Defer keystroke ranking slightly for silky 60fps typing across 9,377 pianos
  const deferredQuery = useDeferredValue(filters.query);
  const deferredFilters = useMemo(
    () => (deferredQuery === filters.query ? filters : { ...filters, query: deferredQuery }),
    [filters, deferredQuery]
  );

  // Single-pass global ranking (then sliced by bounds in O(n) — 2× faster than double-ranking!)
  const globalMatches = useMemo(
    () =>
      filterAndRankPianos(
        pianos,
        { ...deferredFilters, withinBounds: false },
        { userLocation, mapCenter, playedIds: passport.playedPianoIds }
      ),
    [pianos, deferredFilters, userLocation, mapCenter, passport.playedPianoIds]
  );

  const filteredResults = useMemo(() => {
    const hasQuery = deferredFilters.query.trim().length > 0;
    const applyBounds =
      deferredFilters.withinBounds && !hasQuery && !deferredFilters.playedOnly && Boolean(bounds);
    return applyBounds ? filterScoredByBounds(globalMatches, bounds) : globalMatches;
  }, [globalMatches, bounds, deferredFilters.withinBounds, deferredFilters.query, deferredFilters.playedOnly]);

  // Map pins always reflect attribute/query filters (not clipped to previous bounds when panning)
  const mapPianos = useMemo(
    () => globalMatches.map((m) => m.piano),
    [globalMatches]
  );

  const buildShareableUrl = useCallback(
    (piano: Piano | null, activeFilters: SearchFilters) => {
      const base = import.meta.env.BASE_URL || '/';
      const params = new URLSearchParams();
      if (piano && base !== '/') params.set('p', piano.slug);
      if (activeFilters.query.trim()) params.set('q', activeFilters.query.trim());
      if (activeFilters.openNow) params.set('open', '1');
      if (activeFilters.pianoTypes.length > 0) params.set('types', activeFilters.pianoTypes.join(','));
      if (activeFilters.freeAccessOnly) params.set('free', '1');
      if (activeFilters.indoorOnly) params.set('indoor', '1');
      if (activeFilters.sortBy !== 'relevance') params.set('sort', activeFilters.sortBy);

      const qs = params.toString();
      if (base !== '/') {
        return qs ? `${base}?${qs}` : base;
      }
      const pathname = piano ? `/p/${encodeURIComponent(piano.slug)}` : '/';
      return qs ? `${pathname}?${qs}` : pathname;
    },
    []
  );

  const syncUrl = useCallback(
    (piano: Piano | null, mode: 'replace' | 'push' = 'replace', stateObj?: Record<string, unknown>) => {
      if (typeof window === 'undefined') return;
      const next = buildShareableUrl(piano, filters);
      if (mode === 'push') {
        window.history.pushState(stateObj ?? { view: piano ? 'detail' : 'browse' }, '', next);
      } else {
        window.history.replaceState(window.history.state, '', next);
      }
    },
    [buildShareableUrl, filters]
  );

  // Sync active filter query params into URL cleanly (debounced) so filtered views are directly shareable!
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (drawerMode === 'browse') {
        syncUrl(selectedPiano, 'replace');
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [filters, drawerMode, selectedPiano, syncUrl]);

  // Mobile & Desktop Browser Back Gesture Support (closes Booklet -> Editor -> Passport -> Detail before exiting app!)
  const uiStateRef = useRef({ bookletOpen, drawerMode, selectedId });
  uiStateRef.current = { bookletOpen, drawerMode, selectedId };

  useEffect(() => {
    const onPopState = () => {
      const cur = uiStateRef.current;
      if (cur.bookletOpen) {
        setBookletOpen(false);
        return;
      }
      if (cur.drawerMode === 'edit' || cur.drawerMode === 'create' || cur.drawerMode === 'passport') {
        setDrawerMode('browse');
        setEditCoords(null);
        return;
      }
      if (cur.selectedId) {
        setSelectedId(null);
        setMobileDetent('peek');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleSelectPiano = useCallback(
    (piano: Piano) => {
      const shouldPush = selectedId !== piano.id;
      setSelectedId(piano.id);
      setDrawerMode('browse');
      setEditCoords(null);
      setDesktopOpen(true);
      setMobileDetent('half');
      setCameraCommand({ id: Date.now(), lat: piano.lat, lng: piano.lng, zoom: Math.max(mapZoom, 14.5) });
      syncUrl(piano, shouldPush ? 'push' : 'replace', { view: 'detail', id: piano.id });
    },
    [mapZoom, selectedId, syncUrl]
  );

  const handleBackToList = useCallback(() => {
    setSelectedId(null);
    setDrawerMode('browse');
    setEditCoords(null);
    syncUrl(null, 'replace');
  }, [syncUrl]);

  const handleSelectPlace = useCallback((place: PlaceSuggestion) => {
    if (place.extent) {
      const [w, n, e, s] = place.extent;
      setCameraCommand({ id: Date.now(), lat: place.lat, lng: place.lng, bounds: [w, s, e, n] });
    } else {
      setCameraCommand({ id: Date.now(), lat: place.lat, lng: place.lng, zoom: 12.5 });
    }
    setFilters((f) => ({ ...f, query: '', withinBounds: true }));
    setSelectedId(null);
    setDrawerMode('browse');
    setDesktopOpen(true);
  }, []);

  const handleViewportChange = useCallback(
    (nextBounds: MapBoundsBox, nextCenter: { lat: number; lng: number }, nextZoom: number) => {
      setBounds(nextBounds);
      setMapCenter(nextCenter);
      setMapZoom(nextZoom);
      if (nextZoom >= 8 && !filters.withinBounds && drawerMode === 'browse') {
        setShowAreaBtn(true);
      } else if (nextZoom < 7) {
        setShowAreaBtn(false);
      }
    },
    [filters.withinBounds, drawerMode]
  );

  const handleLocateMe = useCallback(() => {
    if (!navigator.geolocation) {
      showToast(t.errorGeoUnsupported);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserLocation(coords);
        setCameraCommand({ id: Date.now(), lat: coords.lat, lng: coords.lng, zoom: 13 });
        setFilters((f) => ({ ...f, sortBy: 'distance' }));
      },
      () => {
        showToast(t.errorGeoDenied);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, [showToast, t.errorGeoUnsupported, t.errorGeoDenied]);

  const handleNearbyOpenNow = useCallback(() => {
    setFilters((f) => ({ ...f, openNow: true, sortBy: 'distance', withinBounds: true }));
    setSelectedId(null);
    setDrawerMode('browse');
    setDesktopOpen(true);
    setMobileDetent('half');
    if (userLocation) {
      setCameraCommand({ id: Date.now(), lat: userLocation.lat, lng: userLocation.lng, zoom: 13 });
    } else {
      handleLocateMe();
    }
  }, [userLocation, handleLocateMe]);

  const handleStartCreate = () => {
    setSelectedId(null);
    setEditCoords(null);
    setAddCoords(mapCenter);
    setDrawerMode('create');
    setDesktopOpen(true);
    setMobileDetent('peek');
    syncUrl(null, 'push', { view: 'create' });
  };

  const handleStartEdit = () => {
    if (!selectedPiano) return;
    setEditCoords({ lat: selectedPiano.lat, lng: selectedPiano.lng });
    setDrawerMode('edit');
    setDesktopOpen(true);
    setMobileDetent('full');
    syncUrl(selectedPiano, 'push', { view: 'edit', id: selectedPiano.id });
  };

  const handlePianoSaved = (saved: Piano) => {
    setPianos((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      return exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
    });
    setSelectedId(saved.id);
    setDrawerMode('browse');
    setEditCoords(null);
    setCameraCommand({ id: Date.now(), lat: saved.lat, lng: saved.lng, zoom: 15 });
    syncUrl(saved, 'replace');
    showToast(drawerMode === 'create' ? saved.name : t.saveChanges);
  };

  const handleOpenPassport = useCallback(() => {
    setSelectedId(null);
    setEditCoords(null);
    setDrawerMode('passport');
    setDesktopOpen(true);
    setMobileDetent('half');
    syncUrl(null, 'push', { view: 'passport' });
  }, [syncUrl]);

  const handleOpenBooklet = useCallback(() => {
    setBookletOpen(true);
    window.history.pushState({ view: 'booklet' }, '', window.location.href);
  }, []);

  const handleDeleteCheckinWithUndo = useCallback(
    (checkinId: string) => {
      const undo = passport.deleteCheckin(checkinId);
      if (undo) {
        showToast(t.checkinDeletedToast, {
          label: t.undoAction,
          onClick: () => {
            undo();
            setToast(null);
          },
          durationMs: 5000,
        });
      }
    },
    [passport.deleteCheckin, showToast, t.checkinDeletedToast, t.undoAction]
  );

  const handleExportBackup = useCallback(() => {
    passport.exportBackupJson();
    showToast(t.backupExportedToast);
  }, [passport.exportBackupJson, showToast, t.backupExportedToast]);

  const handleImportBackup = useCallback(
    async (rawJson: string) => {
      try {
        const added = await passport.importBackupJson(rawJson);
        showToast(t.backupImportedToast(added));
      } catch {
        showToast(t.backupImportError);
      }
    },
    [passport.importBackupJson, showToast, t.backupImportedToast, t.backupImportError]
  );

  const handleResetToWorld = () => {
    setSelectedId(null);
    setDrawerMode('browse');
    setEditCoords(null);
    setFilters(DEFAULT_FILTERS);
    setShowAreaBtn(false);
    syncUrl(null);
    setCameraCommand({ id: Date.now(), lat: 30, lng: 120, zoom: 2.4 });
  };

  const renderPanelContent = () => {
    if (drawerMode === 'create') {
      return (
        <Suspense
          fallback={
            <div className="space-y-3 p-4">
              <div className="h-10 animate-pulse rounded-md bg-[var(--bg-subtle)]" />
              <div className="h-32 animate-pulse rounded-md bg-[var(--bg-subtle)]" />
            </div>
          }
        >
          <PianoEditor
            t={t}
            mode="create"
            coords={addCoords}
            existingPianos={pianos}
            onSelectExisting={handleSelectPiano}
            onCancel={() => setDrawerMode('browse')}
            onSaved={handlePianoSaved}
            onToast={showToast}
          />
        </Suspense>
      );
    }

    if (drawerMode === 'edit' && selectedPiano) {
      return (
        <Suspense
          fallback={
            <div className="space-y-3 p-4">
              <div className="h-10 animate-pulse rounded-md bg-[var(--bg-subtle)]" />
              <div className="h-32 animate-pulse rounded-md bg-[var(--bg-subtle)]" />
            </div>
          }
        >
          <PianoEditor
            t={t}
            mode="edit"
            initialPiano={selectedPiano}
            coords={editCoords ?? { lat: selectedPiano.lat, lng: selectedPiano.lng }}
            onCancel={() => {
              setDrawerMode('browse');
              setEditCoords(null);
            }}
            onSaved={handlePianoSaved}
            onAdjustPinOnMap={() => setMobileDetent('peek')}
            onToast={showToast}
          />
        </Suspense>
      );
    }

    if (drawerMode === 'passport') {
      return (
        <PassportView
          t={t}
          user={passport.user}
          signingIn={passport.signingIn}
          checkins={passport.checkins}
          pianoById={pianoById}
          playedOnly={filters.playedOnly}
          onTogglePlayedOnly={() =>
            setFilters((f) => ({
              ...f,
              playedOnly: !f.playedOnly,
              withinBounds: !f.playedOnly ? false : f.withinBounds,
            }))
          }
          onOpenBooklet={handleOpenBooklet}
          onExportBackup={handleExportBackup}
          onImportBackup={handleImportBackup}
          onSignInGoogle={handleGoogleSignIn}
          onSignOut={passport.signOut}
          onSelectPiano={handleSelectPiano}
          onDeleteCheckin={handleDeleteCheckinWithUndo}
          onBack={() => setDrawerMode('browse')}
        />
      );
    }

    if (selectedPiano) {
      const myCheckinCount = passport.checkins.filter(
        (c) => c.pianoId === selectedPiano.id
      ).length;
      return (
        <PianoDetail
          t={t}
          locale={locale}
          piano={selectedPiano}
          user={passport.user}
          myCheckinCount={myCheckinCount}
          onCheckIn={passport.checkInAtPiano}
          onSignInGoogle={handleGoogleSignIn}
          onBack={handleBackToList}
          onEdit={handleStartEdit}
          onPianoUpdated={handlePianoUpdated}
          onToast={showToast}
        />
      );
    }

    if (loading) {
      return (
        <div className="space-y-3 p-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-md bg-[var(--bg-subtle)]" />
          ))}
        </div>
      );
    }

    if (loadError) {
      return (
        <div className="p-5 text-[13px] text-[var(--status-removed)]">
          {loadError}
        </div>
      );
    }

    return (
      <PianoList
        t={t}
        items={filteredResults}
        totalWorldwide={pianos.filter((p) => p.status !== 'removed').length}
        selectedId={selectedId}
        hoveredId={hoveredId}
        playedIds={passport.playedPianoIds}
        onSelect={handleSelectPiano}
        onHover={setHoveredId}
        onStartAdd={handleStartCreate}
        onResetFilters={() => setFilters(DEFAULT_FILTERS)}
        withinBounds={filters.withinBounds}
      />
    );
  };

  const handleSheetPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const vh = window.innerHeight;
    const currentH =
      mobileDetent === 'peek' ? 60 : mobileDetent === 'half' ? vh * 0.52 : vh * 0.86;
    sheetDragRef.current = { startY: e.clientY, startH: currentH, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleSheetPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = sheetDragRef.current;
    if (!drag) return;
    const delta = drag.startY - e.clientY;
    if (Math.abs(delta) > 5) drag.moved = true;
    if (!drag.moved) return;
    const vh = window.innerHeight;
    const nextH = Math.max(58, Math.min(vh * 0.9, drag.startH + delta));
    setSheetDragHeight(nextH);
  };

  const handleSheetPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = sheetDragRef.current;
    sheetDragRef.current = null;
    if (!drag) return;
    if (!drag.moved) {
      setSheetDragHeight(null);
      setMobileDetent((d) => (d === 'peek' ? 'half' : 'peek'));
      return;
    }
    const vh = window.innerHeight;
    const finalH = Math.max(58, Math.min(vh * 0.9, drag.startH + (drag.startY - e.clientY)));
    setSheetDragHeight(null);
    if (finalH < vh * 0.28) {
      setMobileDetent('peek');
    } else if (finalH < vh * 0.68) {
      setMobileDetent('half');
    } else {
      setMobileDetent('full');
    }
  };

  const mobileTopActions = (
    <>
      <StylePicker
        t={t}
        uiStyle={uiStyle}
        onChangeStyle={handleChangeUiStyle}
        theme={theme}
        onToggleTheme={toggleTheme}
        locale={locale}
        onChangeLocale={setLocale}
        compactMobile
      />
      <button
        type="button"
        onClick={drawerMode === 'create' ? () => setDrawerMode('browse') : handleStartCreate}
        className={`ui-control flex h-11 items-center gap-1 rounded-lg px-3 text-[13px] font-medium whitespace-nowrap shadow-[var(--shadow-control)] ${
          drawerMode === 'create'
            ? 'border border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)]'
            : 'bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]'
        }`}
      >
        <PlusIcon size={15} />
        <span>{t.addPianoShort}</span>
      </button>
    </>
  );

  const desktopDrawerOffset =
    desktopOpen && viewportWidth >= 768 ? (viewportWidth >= 1024 ? 412 : 364) : 0;

  const addCenterOffsetLeft = drawerMode === 'create' ? desktopDrawerOffset : 0;

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {/* FULL-BLEED MAP CANVAS (Primary Hero) */}
      <PianoMap
        pianos={mapPianos}
        theme={theme}
        selectedId={selectedId}
        hoveredId={hoveredId}
        playedIds={passport.playedPianoIds}
        userLocation={userLocation}
        cameraCommand={cameraCommand}
        addMode={drawerMode === 'create'}
        drawerOffsetLeft={desktopDrawerOffset}
        addCenterOffsetLeft={addCenterOffsetLeft}
        editingCoords={drawerMode === 'edit' ? editCoords : null}
        onSelectPiano={handleSelectPiano}
        onHoverPiano={setHoveredId}
        onViewportChange={handleViewportChange}
        onAddCenterChange={setAddCoords}
        onEditingCoordsChange={setEditCoords}
        onLocateMe={handleLocateMe}
        locateLabel={t.locateMe}
        initialCenter={initialCameraRef.current}
      />

      {/* TOP FLOATING COMMAND BAR & UTILITY CHROME (z-40 sits cleanly above the z-30 mobile bottom sheet) */}
      <header className="safe-top-header pointer-events-none absolute right-3 left-3 z-40 flex items-start justify-between gap-2 sm:right-4 sm:left-4">
        <SearchBar
          t={t}
          locale={locale}
          onChangeLocale={setLocale}
          filters={filters}
          onChangeFilters={(next) => {
            setFilters(next);
            if (!desktopOpen) setDesktopOpen(true);
          }}
          onResetFilters={() => setFilters(DEFAULT_FILTERS)}
          quickMatches={globalMatches}
          onSelectPiano={handleSelectPiano}
          onSelectPlace={handleSelectPlace}
          onResetToWorld={handleResetToWorld}
          mobileTopActions={mobileTopActions}
          canInstallPwa={canInstall}
          onInstallPwa={() => {
            promptInstall();
          }}
          playedCount={passport.playedPianoIds.size}
          user={passport.user}
          onOpenPassport={handleOpenPassport}
          onSearchFocus={() => {
            if (mobileDetent === 'full') setMobileDetent('peek');
          }}
          onNearbyOpenNow={handleNearbyOpenNow}
        />

        {/* Desktop / Tablet Top-Right Minimal Instrument Controls */}
        <div className="pointer-events-auto hidden shrink-0 items-center gap-1.5 md:flex">
          {/* Locale Switcher */}
          <div className="ui-control flex h-9 items-center overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5 text-[11.5px] font-medium shadow-[var(--shadow-control)]">
            {(
              [
                { code: 'zh-TW', label: '繁' },
                { code: 'en', label: 'EN' },
                { code: 'ja', label: '日' },
              ] as const
            ).map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => setLocale(item.code)}
                className={`h-full rounded-md px-2 transition ${
                  locale === item.code
                    ? 'bg-[var(--accent)] text-white'
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* UI Style Switcher (Classic Atlas / Cream Journal / Marshmallow / Grid Notebook) */}
          <StylePicker
            t={t}
            uiStyle={uiStyle}
            onChangeStyle={handleChangeUiStyle}
            theme={theme}
          />

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            title={t.toggleTheme}
            aria-label={t.toggleTheme}
            className="ui-control flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-[var(--shadow-control)] hover:bg-[var(--bg-hover)]"
          >
            {theme === 'light' ? <MoonIcon size={16} /> : <SunIcon size={16} />}
          </button>

          {/* Open Data GeoJSON Export */}
          <a
            href={apiUrl('/api/pianos.geojson')}
            download="public-piano-map.geojson"
            title={t.exportGeoJson}
            aria-label={t.exportGeoJson}
            className="ui-control hidden h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-[var(--shadow-control)] hover:bg-[var(--bg-hover)] lg:flex"
          >
            <DownloadIcon size={15} />
          </a>

          {/* GitHub Repository Link */}
          <a
            href="https://github.com/noworneverev/public-piano-map"
            target="_blank"
            rel="noopener noreferrer"
            title="GitHub"
            aria-label="GitHub repository"
            className="ui-control flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-[var(--shadow-control)] hover:bg-[var(--bg-hover)]"
          >
            <GitHubIcon size={15} />
          </a>

          {/* Piano Passport & Google Sync (compact icon+count on 768px tablet, full label on lg+) */}
          <button
            type="button"
            onClick={() => {
              if (drawerMode === 'passport' && desktopOpen) {
                setDrawerMode('browse');
              } else {
                handleOpenPassport();
              }
            }}
            title={t.passportTitle}
            aria-label={t.passportTitle}
            className={`ui-control flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-[12.5px] font-medium whitespace-nowrap shadow-[var(--shadow-control)] ${
              drawerMode === 'passport'
                ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]'
            }`}
          >
            {passport.user?.photoUrl ? (
              <img
                src={passport.user.photoUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="h-5 w-5 rounded-full object-cover"
              />
            ) : (
              <PassportIcon size={15} />
            )}
            <span className="hidden lg:inline">{t.passportLabel}</span>
            {passport.playedPianoIds.size > 0 && (
              <span
                className={`font-mono-tabular rounded-full px-1.5 py-0.5 text-[10.5px] leading-none ${
                  drawerMode === 'passport'
                    ? 'bg-white/20 text-white'
                    : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                }`}
              >
                {passport.playedPianoIds.size}
              </span>
            )}
          </button>

          {/* Primary "+ Add Piano" Button */}
          <button
            type="button"
            onClick={drawerMode === 'create' ? () => setDrawerMode('browse') : handleStartCreate}
            className={`ui-control flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[12.5px] font-medium whitespace-nowrap shadow-[var(--shadow-control)] lg:px-3 ${
              drawerMode === 'create'
                ? 'border border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)]'
                : 'bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]'
            }`}
          >
            <PlusIcon size={15} />
            <span className="lg:hidden">{t.addPianoShort}</span>
            <span className="hidden lg:inline">{t.addPiano}</span>
          </button>
        </div>
      </header>

      {/* OFFLINE STATUS INDICATOR (Subway / MRT friendly) */}
      {!isOnline && (
        <div
          className={`pointer-events-none absolute top-[104px] right-3 left-3 z-20 flex justify-center md:top-16 ${
            desktopOpen ? 'md:left-[380px] lg:left-[428px]' : 'md:left-4'
          }`}
        >
          <div className="rounded-full border border-[var(--border-strong)] bg-[var(--ink-primary)] px-3.5 py-1 text-[11.5px] font-medium text-[var(--bg-surface)] shadow-[var(--shadow-control)]">
            {t.offlineBanner}
          </div>
        </div>
      )}

      {/* ADD MODE CROSSHAIR BANNER (Aligned cleanly above the padded crosshair center) */}
      {drawerMode === 'create' && (
        <div
          style={addCenterOffsetLeft ? { left: addCenterOffsetLeft, right: 0 } : undefined}
          className={`pointer-events-none absolute top-[104px] z-20 flex justify-center md:top-16 ${
            addCenterOffsetLeft ? '' : 'right-3 left-3 md:right-4 md:left-4'
          }`}
        >
          <div className="rounded-full border border-[var(--accent)] bg-[var(--bg-surface-elevated)] px-4 py-1.5 text-center text-[12px] font-medium text-[var(--ink-primary)] shadow-[var(--shadow-panel)]">
            {t.addModeBannerTitle}
          </div>
        </div>
      )}

      {/* SEARCH THIS AREA FLOATING PILL (Centered cleanly in the visible map canvas) */}
      {showAreaBtn && isOnline && drawerMode === 'browse' && !filters.withinBounds && (
        <div
          className={`pointer-events-none absolute top-[104px] right-3 left-3 z-20 flex justify-center md:top-16 ${
            desktopOpen ? 'md:left-[380px] lg:left-[428px] md:right-4' : 'md:left-4 md:right-4'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setFilters((f) => ({ ...f, withinBounds: true }));
              setShowAreaBtn(false);
            }}
            className="pointer-events-auto rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-3.5 py-1.5 text-[12px] font-medium text-[var(--ink-primary)] shadow-[var(--shadow-control)] transition hover:bg-[var(--bg-hover)]"
          >
            {t.searchThisArea}
          </button>
        </div>
      )}

      {/* DESKTOP & TABLET FLOATING INSPECTOR SHEET (Responsive width: 348px tablet / 396px desktop) */}
      <aside
        className={`pointer-events-none absolute top-[104px] bottom-4 left-4 z-20 hidden transition-transform duration-200 ease-out md:flex md:w-[348px] lg:w-[396px] ${
          desktopOpen ? 'translate-x-0' : '-translate-x-[calc(100%+20px)]'
        }`}
      >
        <div className="ui-panel pointer-events-auto relative flex h-full w-full flex-col overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-panel)]">
          <div className="atlas-scroll flex-1 overflow-y-auto">{renderPanelContent()}</div>
        </div>

        {/* Sleek Edge Collapse Tab */}
        <button
          type="button"
          onClick={() => setDesktopOpen((v) => !v)}
          title={desktopOpen ? t.closeDrawer : t.openDrawer}
          aria-label={desktopOpen ? t.closeDrawer : t.openDrawer}
          className="ui-tab-edge pointer-events-auto absolute top-7 -right-8 flex h-10 w-8 items-center justify-center rounded-r-lg border border-l-0 border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] shadow-[var(--shadow-control)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
        >
          <ChevronIcon
            size={15}
            className={`transition-transform ${desktopOpen ? 'rotate-90' : '-rotate-90'}`}
          />
        </button>
      </aside>

      {/* QUICK REGIONAL ATLAS JUMPS (Centered cleanly in the visible map area, clear of drawer & zoom controls) */}
      {mapZoom < 8.5 && drawerMode === 'browse' && (
        <div
          className={`pointer-events-none absolute right-[68px] z-10 hidden justify-center md:bottom-11 md:flex lg:right-16 lg:bottom-4 ${
            desktopOpen ? 'md:left-[376px] lg:left-[428px]' : 'left-4'
          }`}
        >
          <div className="ui-chip pointer-events-auto flex items-center gap-0.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)]/92 p-1 shadow-[var(--shadow-control)] backdrop-blur-sm lg:gap-1">
            {QUICK_REGIONS.map((reg) => (
              <button
                key={reg.label}
                type="button"
                onClick={() =>
                  setCameraCommand({
                    id: Date.now(),
                    lat: reg.lat,
                    lng: reg.lng,
                    zoom: reg.zoom,
                  })
                }
                className="rounded-full px-2 py-1 text-[11px] font-medium whitespace-nowrap text-[var(--ink-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] lg:px-2.5 lg:text-[11.5px]"
              >
                {locale === 'zh-TW' ? reg.labelZh : locale === 'ja' ? reg.labelJa : reg.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* MOBILE NATIVE-FEELING SWIPE-DRAG 3-DETENT BOTTOM SHEET */}
      <section
        style={{
          height:
            sheetDragHeight !== null
              ? `${sheetDragHeight}px`
              : mobileDetent === 'peek'
                ? 'calc(64px + env(safe-area-inset-bottom, 0px))'
                : mobileDetent === 'half'
                  ? '52dvh'
                  : '86dvh',
        }}
        className={`ui-sheet safe-bottom-pad absolute right-0 bottom-0 left-0 z-30 flex flex-col overflow-hidden rounded-t-2xl border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-panel)] md:hidden ${
          sheetDragHeight === null ? 'transition-[height] duration-200 ease-out' : ''
        }`}
      >
        <div className="flex h-[64px] shrink-0 flex-col border-b border-[var(--border-hairline)] px-4 select-none">
          {/* Dedicated swipe/tap drag handle bar (no nested buttons!) */}
          <div
            onPointerDown={handleSheetPointerDown}
            onPointerMove={handleSheetPointerMove}
            onPointerUp={handleSheetPointerUp}
            onPointerCancel={handleSheetPointerUp}
            className="flex h-5 w-full cursor-grab touch-none items-center justify-center active:cursor-grabbing"
          >
            <span className="h-1 w-10 rounded-full bg-[var(--border-strong)]" />
          </div>

          {/* Sibling interactive row: Left summary button + Right actions (valid HTML, zero nested buttons) */}
          <div className="flex flex-1 items-center justify-between gap-2 pb-1.5 text-[12.5px]">
            {drawerMode === 'create' && mobileDetent === 'peek' ? (
              <button
                type="button"
                onClick={() => setMobileDetent('full')}
                className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-[13px] font-medium text-white shadow-[var(--shadow-control)]"
              >
                <span>{t.confirmPinFillForm}</span>
              </button>
            ) : drawerMode === 'edit' && mobileDetent === 'peek' ? (
              <button
                type="button"
                onClick={() => setMobileDetent('full')}
                className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-[var(--ink-primary)] px-4 text-[13px] font-medium text-[var(--bg-surface)]"
              >
                <span>{t.doneAdjustingPin}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setMobileDetent((d) => (d === 'peek' ? 'half' : 'peek'))}
                  className="font-mono-tabular flex min-w-0 flex-1 items-center gap-1.5 truncate text-left font-medium text-[var(--ink-primary)]"
                >
                  <span className="truncate">
                    {drawerMode === 'passport'
                      ? t.passportTitle
                      : drawerMode === 'create'
                        ? t.addPiano
                        : drawerMode === 'edit'
                          ? t.editModeTitle
                          : selectedPiano
                            ? selectedPiano.name
                            : filters.withinBounds
                              ? t.pianosInView(filteredResults.length)
                              : `${filteredResults.length.toLocaleString()} · ${t.brand}`}
                  </span>
                </button>

                <div className="flex shrink-0 items-center gap-2">
                  {drawerMode === 'browse' && (
                    <button
                      type="button"
                      onClick={handleOpenPassport}
                      aria-label={t.passportTitle}
                      className="flex h-7 items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 text-[11.5px] font-medium whitespace-nowrap text-[var(--ink-primary)]"
                    >
                      {passport.user?.photoUrl ? (
                        <img
                          src={passport.user.photoUrl}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="h-4 w-4 rounded-full object-cover"
                        />
                      ) : (
                        <PassportIcon size={12.5} className="text-[var(--accent)]" />
                      )}
                      <span>{t.passportLabel}</span>
                      {passport.playedPianoIds.size > 0 && (
                        <span className="font-mono-tabular text-[10.5px] text-[var(--ink-secondary)]">
                          {passport.playedPianoIds.size}
                        </span>
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setMobileDetent((d) => (d === 'peek' ? 'half' : 'peek'))}
                    className="px-1 py-1 text-[11.5px] font-medium text-[var(--ink-tertiary)] hover:text-[var(--ink-primary)]"
                  >
                    {mobileDetent === 'peek' ? t.openDrawer : t.closeDrawer}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        <div
          className={`atlas-scroll flex-1 overflow-y-auto transition-opacity duration-150 ${
            mobileDetent === 'peek' && sheetDragHeight === null
              ? 'pointer-events-none opacity-0'
              : 'opacity-100'
          }`}
        >
          {renderPanelContent()}
        </div>
      </section>

      {/* TACTILE PIANO PASSPORT BOOKLET MODAL (Lazy-loaded on first open!) */}
      {bookletOpen && (
        <Suspense fallback={null}>
          <PassportBookletModal
            open={bookletOpen}
            t={t}
            locale={locale}
            user={passport.user}
            checkins={passport.checkins}
            pianoById={pianoById}
            onClose={() => setBookletOpen(false)}
            onSelectPiano={handleSelectPiano}
            onSignInGoogle={handleGoogleSignIn}
            onToast={showToast}
          />
        </Suspense>
      )}

      {/* EPHEMERAL ACTIONABLE TOAST (Supports Undo!) */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full bg-[var(--ink-primary)] px-4 py-2 text-[12.5px] font-medium text-[var(--bg-surface)] shadow-[var(--shadow-panel)] md:bottom-6"
        >
          <span>{toast.message}</span>
          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              onClick={toast.onAction}
              className="rounded-full bg-[var(--accent)] px-2.5 py-0.5 text-[11.5px] font-semibold text-white transition hover:bg-[var(--accent-hover)]"
            >
              {toast.actionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

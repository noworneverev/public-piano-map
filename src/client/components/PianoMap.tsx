import { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import Supercluster from 'supercluster';
import { computeFreshness } from '../../shared/hours';
import type { Piano, ThemeMode } from '../../shared/types';
import type { MapBoundsBox } from '../lib/search';
import { LocateIcon } from './Icons';

export interface MapCameraCommand {
  id: number;
  lat: number;
  lng: number;
  zoom?: number;
  bounds?: [number, number, number, number]; // [west, south, east, north]
}

interface PianoMapProps {
  pianos: Piano[];
  theme: ThemeMode;
  selectedId: string | null;
  hoveredId: string | null;
  playedIds: Set<string>;
  userLocation: { lat: number; lng: number } | null;
  cameraCommand: MapCameraCommand | null;
  addMode: boolean;
  drawerOffsetLeft?: number;
  addCenterOffsetLeft?: number;
  editingCoords: { lat: number; lng: number } | null;
  onSelectPiano: (piano: Piano) => void;
  onHoverPiano: (id: string | null) => void;
  onViewportChange: (bounds: MapBoundsBox, center: { lat: number; lng: number }, zoom: number) => void;
  onAddCenterChange: (coords: { lat: number; lng: number }) => void;
  onEditingCoordsChange: (coords: { lat: number; lng: number }) => void;
  onLocateMe: () => void;
  locateLabel: string;
  initialCenter: { lat: number; lng: number; zoom: number };
}

const LIGHT_STYLE = 'https://tiles.openfreemap.org/styles/positron';
const DARK_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

const GRAND_SVG = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M5 19V7.5C5 4.7 7.3 3 10.2 3C13.6 3 15 5.4 15.6 7.8C16.1 9.8 19 10.5 19 13.8V19H5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M5 15.5H19" stroke="currentColor" stroke-width="1.5"/></svg>`;
const UPRIGHT_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><rect x="4.5" y="4" width="15" height="16" rx="1.5" stroke="currentColor" stroke-width="1.8"/><path d="M4.5 12.5H19.5" stroke="currentColor" stroke-width="1.6"/><path d="M8.5 12.5V15.5M12 12.5V15.5M15.5 12.5V15.5" stroke="currentColor" stroke-width="1.5"/></svg>`;

function getStatusDotColor(piano: Piano): string {
  if (piano.status === 'removed') return 'var(--status-removed)';
  if (piano.status === 'temporarily_closed' || piano.status === 'limited' || piano.issueTags.length > 0) {
    return 'var(--status-limited)';
  }
  const freshness = computeFreshness(piano.lastVerifiedAt);
  if (freshness === 'fresh' || freshness === 'recent') return 'var(--status-active)';
  return 'var(--status-stale)';
}

type ClusterProps = {
  cluster: false;
  pianoId: string;
};

export function PianoMap({
  pianos,
  theme,
  selectedId,
  hoveredId,
  playedIds,
  userLocation,
  cameraCommand,
  addMode,
  drawerOffsetLeft = 0,
  addCenterOffsetLeft = 0,
  editingCoords,
  onSelectPiano,
  onHoverPiano,
  onViewportChange,
  onAddCenterChange,
  onEditingCoordsChange,
  onLocateMe,
  locateLabel,
  initialCenter,
}: PianoMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<Map<string, maplibregl.Marker>>(new Map());
  const userMarkerRef = useRef<maplibregl.Marker | null>(null);
  const editPinRef = useRef<maplibregl.Marker | null>(null);
  const currentThemeRef = useRef<ThemeMode>(theme);
  const [mapReady, setMapReady] = useState(false);
  const [renderTick, setRenderTick] = useState(0);
  const [hoverLabel, setHoverLabel] = useState<{
    piano: Piano;
    x: number;
    y: number;
  } | null>(null);

  const pianoById = useMemo(() => {
    const m = new Map<string, Piano>();
    for (const p of pianos) m.set(p.id, p);
    return m;
  }, [pianos]);

  // Always read latest Piano object inside long-lived DOM marker event listeners (fixes stale closure after edit!)
  const pianoByIdRef = useRef(pianoById);
  pianoByIdRef.current = pianoById;

  const drawerOffsetLeftRef = useRef(drawerOffsetLeft);
  drawerOffsetLeftRef.current = drawerOffsetLeft;

  // Build spatial Supercluster index
  const clusterIndex = useMemo(() => {
    const idx = new Supercluster<ClusterProps>({
      radius: 48,
      maxZoom: 12,
      minPoints: 2,
    });
    idx.load(
      pianos.map((p) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
        properties: { cluster: false, pianoId: p.id },
      }))
    );
    return idx;
  }, [pianos]);

  const callbacksRef = useRef({
    onSelectPiano,
    onHoverPiano,
    onViewportChange,
    onAddCenterChange,
    onEditingCoordsChange,
    addMode,
  });
  callbacksRef.current = {
    onSelectPiano,
    onHoverPiano,
    onViewportChange,
    onAddCenterChange,
    onEditingCoordsChange,
    addMode,
  };

  // Initialize MapLibre GL once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: theme === 'dark' ? DARK_STYLE : LIGHT_STYLE,
      center: [initialCenter.lng, initialCenter.lat],
      zoom: initialCenter.zoom,
      minZoom: 1.6,
      maxZoom: 19,
      attributionControl: { compact: true },
    });

    const emitViewport = () => {
      const b = map.getBounds();
      const c = map.getCenter();
      callbacksRef.current.onViewportChange(
        {
          north: b.getNorth(),
          south: b.getSouth(),
          east: b.getEast(),
          west: b.getWest(),
        },
        { lat: c.lat, lng: c.lng },
        map.getZoom()
      );
      if (callbacksRef.current.addMode) {
        callbacksRef.current.onAddCenterChange({ lat: c.lat, lng: c.lng });
      }
      setRenderTick((t) => t + 1);
    };

    map.on('load', () => {
      setMapReady(true);
      emitViewport();
    });

    map.on('moveend', emitViewport);
    map.on('zoomend', emitViewport);
    map.on('move', () => {
      setHoverLabel(null);
    });

    mapRef.current = map;

    return () => {
      for (const m of markersRef.current.values()) m.remove();
      markersRef.current.clear();
      userMarkerRef.current?.remove();
      editPinRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch vector style cleanly when theme toggles
  useEffect(() => {
    const map = mapRef.current;
    if (!map || currentThemeRef.current === theme) return;
    currentThemeRef.current = theme;
    map.setStyle(theme === 'dark' ? DARK_STYLE : LIGHT_STYLE);
  }, [theme]);

  // Execute camera fly-to / fitBounds commands
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !cameraCommand) return;

    if (cameraCommand.bounds) {
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const leftPad = vw >= 1024 ? 420 : vw >= 768 ? 368 : 24;
      map.fitBounds(cameraCommand.bounds, {
        padding: { top: 96, bottom: vw >= 768 ? 72 : 110, left: leftPad, right: vw >= 768 ? 64 : 24 },
        maxZoom: 14,
        duration: 750,
      });
    } else {
      const leftPad = drawerOffsetLeftRef.current;
      map.flyTo({
        center: [cameraCommand.lng, cameraCommand.lat],
        zoom: cameraCommand.zoom ?? Math.max(map.getZoom(), 14),
        padding: leftPad > 0 ? { left: leftPad, top: 64, right: 24, bottom: 24 } : undefined,
        duration: 720,
        essential: true,
      });
    }
  }, [cameraCommand]);

  // Align map logical center with visible canvas during "+ Add Piano" mode
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const leftPad = addMode ? addCenterOffsetLeft : 0;
    map.setPadding({ left: leftPad, top: 0, right: 0, bottom: 0 });
    if (addMode) {
      const c = map.getCenter();
      onAddCenterChange({ lat: c.lat, lng: c.lng });
    }
  }, [addMode, addCenterOffsetLeft, onAddCenterChange]);

  // Render draggable vermilion pin during inline edit mode
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!editingCoords) {
      editPinRef.current?.remove();
      editPinRef.current = null;
      return;
    }

    if (!editPinRef.current) {
      const el = document.createElement('div');
      el.style.width = '28px';
      el.style.height = '28px';
      el.style.borderRadius = '999px';
      el.style.background = 'var(--accent)';
      el.style.border = '3px solid #ffffff';
      el.style.boxShadow = '0 0 0 4px var(--accent-soft), 0 6px 16px rgba(0,0,0,0.3)';
      el.style.cursor = 'grab';
      el.title = 'Drag to adjust exact piano position';

      const marker = new maplibregl.Marker({ element: el, draggable: true })
        .setLngLat([editingCoords.lng, editingCoords.lat])
        .addTo(map);

      marker.on('dragend', () => {
        const ll = marker.getLngLat();
        callbacksRef.current.onEditingCoordsChange({ lat: ll.lat, lng: ll.lng });
      });

      editPinRef.current = marker;
    } else {
      editPinRef.current.setLngLat([editingCoords.lng, editingCoords.lat]);
    }
  }, [editingCoords]);

  // Render user GPS location marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!userLocation) {
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      return;
    }

    if (!userMarkerRef.current) {
      const el = document.createElement('div');
      el.style.width = '14px';
      el.style.height = '14px';
      el.style.borderRadius = '999px';
      el.style.background = '#2563eb';
      el.style.border = '2.5px solid #ffffff';
      el.style.boxShadow = '0 0 0 5px rgba(37, 99, 235, 0.22)';
      userMarkerRef.current = new maplibregl.Marker({ element: el })
        .setLngLat([userLocation.lng, userLocation.lat])
        .addTo(map);
    } else {
      userMarkerRef.current.setLngLat([userLocation.lng, userLocation.lat]);
    }
  }, [userLocation]);

  // Sync clustered & individual piano markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const bounds = map.getBounds();
    const zoom = Math.floor(map.getZoom());
    const bbox: [number, number, number, number] = [
      Math.max(-180, bounds.getWest() - 1.5),
      Math.max(-85, bounds.getSouth() - 1.5),
      Math.min(180, bounds.getEast() + 1.5),
      Math.min(85, bounds.getNorth() + 1.5),
    ];

    const clusters = clusterIndex.getClusters(bbox, zoom);
    const nextKeys = new Set<string>();

    for (const feature of clusters) {
      const [lng, lat] = feature.geometry.coordinates;
      const props = feature.properties as
        | { cluster: true; cluster_id: number; point_count: number }
        | ClusterProps;

      if (props.cluster) {
        const key = `cluster-${props.cluster_id}`;
        nextKeys.add(key);

        let marker = markersRef.current.get(key);
        if (!marker) {
          const count = props.point_count;
          const size =
            count >= 500 ? 48 : count >= 100 ? 44 : count >= 25 ? 40 : count >= 10 ? 36 : 32;
          const label = count >= 1000 ? `${(count / 1000).toFixed(1)}k` : String(count);
          const el = document.createElement('button');
          el.type = 'button';
          el.className = 'piano-cluster';
          el.style.width = `${size}px`;
          el.style.height = `${size}px`;
          el.innerHTML = `<span class="piano-cluster-inner">${label}</span>`;
          el.setAttribute('aria-label', `${count} pianos in this cluster`);
          el.addEventListener('click', (e) => {
            e.stopPropagation();
            const expansionZoom = Math.min(
              clusterIndex.getClusterExpansionZoom(props.cluster_id),
              15
            );
            map.easeTo({ center: [lng, lat], zoom: expansionZoom, duration: 520 });
          });

          marker = new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).addTo(map);
          markersRef.current.set(key, marker);
        } else {
          marker.setLngLat([lng, lat]);
        }
      } else {
        const piano = pianoById.get(props.pianoId);
        if (!piano) continue;
        const key = `piano-${piano.id}`;
        nextKeys.add(key);

        const isSelected = selectedId === piano.id;
        const isHovered = hoveredId === piano.id;
        const freshness = computeFreshness(piano.lastVerifiedAt);
        const isStale = freshness === 'aging' || freshness === 'stale';

        let marker = markersRef.current.get(key);
        const targetType = piano.pianoType === 'grand' ? 'grand' : 'upright';
        if (!marker) {
          const pianoId = piano.id;
          const el = document.createElement('button');
          el.type = 'button';
          el.dataset.iconType = targetType;
          el.setAttribute('aria-label', piano.name);
          el.innerHTML = `<span class="piano-marker-badge">${
            targetType === 'grand' ? GRAND_SVG : UPRIGHT_SVG
          }<span class="piano-marker-dot"></span></span>`;

          el.addEventListener('click', (e) => {
            e.stopPropagation();
            const latest = pianoByIdRef.current.get(pianoId);
            if (latest) callbacksRef.current.onSelectPiano(latest);
          });
          el.addEventListener('mouseenter', () => {
            const latest = pianoByIdRef.current.get(pianoId);
            if (!latest) return;
            callbacksRef.current.onHoverPiano(latest.id);
            const pt = map.project([latest.lng, latest.lat]);
            setHoverLabel({ piano: latest, x: pt.x, y: pt.y });
          });
          el.addEventListener('mouseleave', () => {
            callbacksRef.current.onHoverPiano(null);
            setHoverLabel(null);
          });

          marker = new maplibregl.Marker({ element: el, anchor: 'center' })
            .setLngLat([piano.lng, piano.lat])
            .addTo(map);
          markersRef.current.set(key, marker);
        } else {
          marker.setLngLat([piano.lng, piano.lat]);
          const el = marker.getElement();
          if (el.getAttribute('aria-label') !== piano.name) {
            el.setAttribute('aria-label', piano.name);
          }
          if (el.dataset.iconType !== targetType) {
            el.dataset.iconType = targetType;
            el.innerHTML = `<span class="piano-marker-badge">${
              targetType === 'grand' ? GRAND_SVG : UPRIGHT_SVG
            }<span class="piano-marker-dot"></span></span>`;
          }
        }

        const el = marker.getElement();
        el.classList.add('piano-marker');
        el.classList.toggle('is-grand', piano.pianoType === 'grand');
        el.classList.toggle('is-upright', piano.pianoType !== 'grand');
        el.classList.toggle('is-selected', isSelected);
        el.classList.toggle('is-hovered', isHovered);
        el.classList.toggle('is-played', playedIds.has(piano.id));
        el.classList.toggle('is-stale', isStale);
        el.classList.toggle('is-removed', piano.status === 'removed');
        el.style.zIndex = isSelected
          ? '30'
          : isHovered
            ? '20'
            : playedIds.has(piano.id)
              ? '10'
              : piano.pianoType === 'grand'
                ? '6'
                : '3';

        const dot = el.querySelector('.piano-marker-dot') as HTMLElement | null;
        if (dot) {
          dot.style.backgroundColor = getStatusDotColor(piano);
        }
      }
    }

    // Prune markers outside current viewport/cluster set
    for (const [key, marker] of markersRef.current.entries()) {
      if (!nextKeys.has(key)) {
        marker.remove();
        markersRef.current.delete(key);
      }
    }
  }, [clusterIndex, mapReady, renderTick, pianoById, selectedId, hoveredId, playedIds]);

  const handleZoom = (delta: number) => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ zoom: map.getZoom() + delta, duration: 240 });
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[var(--bg-canvas)]">
      <div ref={containerRef} className="h-full w-full" />

      {/* Subtle Swiss Cartographic Hover Tooltip */}
      {hoverLabel && !addMode && (
        <div
          className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-[calc(100%+26px)] whitespace-nowrap rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-2.5 py-1.5 shadow-[var(--shadow-control)]"
          style={{ left: hoverLabel.x, top: hoverLabel.y }}
        >
          <div className="text-[12px] font-medium leading-tight text-[var(--ink-primary)]">
            {hoverLabel.piano.name}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--ink-tertiary)]">
            <span>
              {hoverLabel.piano.city}, {hoverLabel.piano.countryCode}
            </span>
            {hoverLabel.piano.brand && (
              <>
                <span>·</span>
                <span>
                  {hoverLabel.piano.brand}
                  {hoverLabel.piano.model ? ` ${hoverLabel.piano.model}` : ''}
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Precision Center Crosshair for "+ Add Piano" Mode (aligned with padded map center) */}
      {addMode && (
        <div
          style={{ left: addCenterOffsetLeft }}
          className="pointer-events-none absolute inset-y-0 right-0 z-20 flex items-center justify-center"
        >
          <div className="relative flex items-center justify-center">
            <span className="absolute h-10 w-[1.5px] bg-[var(--accent)]/60" />
            <span className="absolute h-[1.5px] w-10 bg-[var(--accent)]/60" />
            <span className="h-4 w-4 rounded-full border-2 border-white bg-[var(--accent)] shadow-[0_0_0_4px_var(--accent-soft),0_4px_12px_rgba(0,0,0,0.28)]" />
          </div>
        </div>
      )}

      {/* Minimal Bottom-Right Instrument Map Controls (clear of mobile peek sheet & attribution) */}
      <div className="map-controls-anchor absolute right-3 z-20 flex flex-col gap-1.5 sm:right-4">
        <button
          type="button"
          onClick={onLocateMe}
          title={locateLabel}
          aria-label={locateLabel}
          className="ui-control flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-[var(--shadow-control)] transition hover:bg-[var(--bg-hover)] md:h-10 md:w-10"
        >
          <LocateIcon size={17} />
        </button>

        <div className="ui-control flex flex-col overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-control)]">
          <button
            type="button"
            onClick={() => handleZoom(1.2)}
            aria-label="Zoom in"
            className="flex h-10 w-11 items-center justify-center border-b border-[var(--border-hairline)] font-mono-tabular text-[17px] text-[var(--ink-primary)] transition hover:bg-[var(--bg-hover)] md:h-9 md:w-10 md:text-[16px]"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => handleZoom(-1.2)}
            aria-label="Zoom out"
            className="flex h-10 w-11 items-center justify-center font-mono-tabular text-[17px] text-[var(--ink-primary)] transition hover:bg-[var(--bg-hover)] md:h-9 md:w-10 md:text-[16px]"
          >
            −
          </button>
        </div>
      </div>
    </div>
  );
}

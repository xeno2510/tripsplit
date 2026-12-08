import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Map as MapIcon, Compass, Maximize2, Minimize2 } from 'lucide-react';
import type { Stop } from '../types';
import { TRAVEL_MODE_MAP } from '../lib/constants';
import { formatDurationMinutes } from '../lib/cities';
import { cn } from './ui';

interface RouteMapProps {
  stops: Stop[];
  selectedStopId?: string | null;
  onSelectStop?: (stopId: string) => void;
  totalDistanceKm: number;
  totalTravelMinutes: number;
}

export const RouteMap: React.FC<RouteMapProps> = ({
  stops,
  selectedStopId,
  onSelectStop,
  totalDistanceKm,
  totalTravelMinutes,
}) => {
  const ordered = useMemo(() => [...stops].sort((a, b) => a.pos - b.pos), [stops]);
  const mapped = useMemo(
    () =>
      ordered.filter(
        (s) =>
          s.lat != null &&
          s.lng != null &&
          Number.isFinite(s.lat) &&
          Number.isFinite(s.lng) &&
          !(s.lat === 0 && s.lng === 0)
      ),
    [ordered]
  );

  const [viewMode, setViewMode] = useState<'leaflet' | 'svg'>(mapped.length >= 1 ? 'leaflet' : 'svg');
  const [tileErrorCount, setTileErrorCount] = useState(0);
  const [expanded, setExpanded] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  // Auto-switch to clean vector diagram if no geocoded stops or tiles fail completely
  const effectiveMode = mapped.length === 0 || tileErrorCount > 8 ? 'svg' : viewMode;

  useEffect(() => {
    if (effectiveMode !== 'leaflet' || !containerRef.current) return;

    if (!mapRef.current) {
      const map = L.map(containerRef.current, {
        zoomControl: true,
        scrollWheelZoom: false,
        attributionControl: true,
      });

      const tiles = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: '&copy; Esri &copy; OpenStreetMap contributors',
          maxZoom: 18,
        }
      );
      tiles.on('tileerror', () => {
        setTileErrorCount((c) => c + 1);
      });
      tiles.addTo(map);
      layerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
    }

    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    // Draw legs between consecutive geocoded stops
    for (let i = 0; i < mapped.length - 1; i++) {
      const a = mapped[i];
      const b = mapped[i + 1];
      const modeMeta = TRAVEL_MODE_MAP[a.mode_to_next] ?? TRAVEL_MODE_MAP.car;

      // Subtle white halo under route line for crisp editorial readability
      L.polyline(
        [
          [a.lat!, a.lng!],
          [b.lat!, b.lng!],
        ],
        {
          color: '#FFFFFF',
          weight: 7,
          opacity: 0.9,
          lineCap: 'round',
        }
      ).addTo(layer);

      const line = L.polyline(
        [
          [a.lat!, a.lng!],
          [b.lat!, b.lng!],
        ],
        {
          color: modeMeta.color,
          weight: 3.5,
          opacity: 0.95,
          dashArray: modeMeta.dashArray,
          lineCap: 'round',
        }
      ).addTo(layer);

      const distText = a.distance_to_next_km ? ` · ${a.distance_to_next_km} km` : '';
      const durText = a.travel_minutes_to_next
        ? ` · ~${formatDurationMinutes(a.travel_minutes_to_next)}`
        : '';

      // Construct safe DOM nodes (no HTML string interpolation — prevents XSS)
      const tipEl = document.createElement('div');
      const tipTitle = document.createElement('div');
      tipTitle.style.cssText = 'font-weight:600;font-size:12px;';
      tipTitle.textContent = `${a.name} → ${b.name}`;
      const tipSub = document.createElement('div');
      tipSub.style.cssText = 'font-size:11px;color:#4D4843;';
      tipSub.textContent = `${modeMeta.label}${distText}${durText}`;
      tipEl.append(tipTitle, tipSub);
      line.bindTooltip(tipEl, { sticky: true });
    }

    // O(1) lookup map from stop ID to route order index
    const indexById = new Map(ordered.map((s, i) => [s.id, i]));

    // Draw numbered editorial pin markers
    mapped.forEach((stop) => {
      const idx = indexById.get(stop.id) ?? 0;
      const isOrigin = idx === 0;
      const isDest = idx === ordered.length - 1 && ordered.length > 1;
      const isSelected = stop.id === selectedStopId;
      const bg = isOrigin ? '#0F766E' : isDest ? '#181715' : '#C85A32';
      const ring = isSelected ? 'box-shadow:0 0 0 4px rgba(200,90,50,0.32), 0 4px 12px rgba(0,0,0,0.28);transform:scale(1.12);' : 'box-shadow:0 3px 10px rgba(0,0,0,0.24);';

      const icon = L.divIcon({
        className: 'tripsplit-pin',
        html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:999px;background:${bg};color:#FAF8F4;font-weight:700;font-size:12px;border:2.5px solid #FFFFFF;transition:all .15s;${ring}">${idx + 1}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      const marker = L.marker([stop.lat!, stop.lng!], {
        icon,
        title: `${idx + 1}. ${stop.name}`,
        alt: `Stop ${idx + 1}: ${stop.name}`,
      }).addTo(layer);

      // Safe DOM popup (no raw HTML interpolation — immune to stored XSS)
      const popEl = document.createElement('div');
      popEl.style.cssText = 'min-width:140px;padding:2px 4px;';
      const roleEl = document.createElement('div');
      roleEl.style.cssText =
        'font-size:10px;text-transform:uppercase;letter-spacing:.06em;color:#5E5852;font-weight:600;';
      roleEl.textContent = isOrigin ? 'Origin' : isDest ? 'Destination' : `Stop ${idx + 1}`;
      const nameEl = document.createElement('div');
      nameEl.style.cssText = 'font-weight:700;font-size:13px;color:#181715;margin-top:1px;';
      nameEl.textContent = stop.name;
      popEl.append(roleEl, nameEl);
      if (stop.duration_label) {
        const durEl = document.createElement('div');
        durEl.style.cssText = 'font-size:11px;color:#0F766E;margin-top:2px;';
        durEl.textContent = stop.duration_label;
        popEl.appendChild(durEl);
      }
      marker.bindPopup(popEl);
      marker.on('click', () => {
        onSelectStop?.(stop.id);
      });
    });

    if (mapped.length === 1) {
      map.setView([mapped[0].lat!, mapped[0].lng!], 10);
    } else if (mapped.length > 1) {
      const bounds = L.latLngBounds(mapped.map((s) => [s.lat!, s.lng!] as [number, number]));
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 12 });
    }

    const resizeTimer = window.setTimeout(() => map.invalidateSize(), 120);
    return () => window.clearTimeout(resizeTimer);
  }, [effectiveMode, mapped, ordered, selectedStopId, onSelectStop, expanded]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerRef.current = null;
      }
    };
  }, [effectiveMode]);

  // Unique travel modes used in this trip for compact legend
  const usedModes = useMemo(() => {
    const set = new Set<string>();
    for (let i = 0; i < ordered.length - 1; i++) set.add(ordered[i].mode_to_next);
    return Array.from(set).map((id) => TRAVEL_MODE_MAP[id as keyof typeof TRAVEL_MODE_MAP]).filter(Boolean);
  }, [ordered]);

  // Compute SVG fallback projection
  const svgPoints = useMemo(() => {
    if (ordered.length === 0) return [];
    const width = 460;
    const height = 240;
    const padX = 52;
    const padY = 44;

    if (mapped.length === ordered.length && mapped.length >= 2) {
      const lats = mapped.map((s) => s.lat!);
      const lngs = mapped.map((s) => s.lng!);
      const minLat = Math.min(...lats);
      const maxLat = Math.max(...lats);
      const minLng = Math.min(...lngs);
      const maxLng = Math.max(...lngs);
      const spanLat = Math.max(0.05, maxLat - minLat);
      const spanLng = Math.max(0.05, maxLng - minLng);

      return ordered.map((s) => ({
        stop: s,
        x: padX + ((s.lng! - minLng) / spanLng) * (width - padX * 2),
        y: height - padY - ((s.lat! - minLat) / spanLat) * (height - padY * 2),
      }));
    }

    // Graceful schematic wave layout when coordinates aren't set
    return ordered.map((s, i) => {
      const t = ordered.length === 1 ? 0.5 : i / (ordered.length - 1);
      const x = padX + t * (width - padX * 2);
      const y = height / 2 + Math.sin(t * Math.PI * 1.6) * 44 * (i % 2 === 0 ? -0.6 : 0.7);
      return { stop: s, x, y };
    });
  }, [ordered, mapped]);

  return (
    <div className="rounded-2xl border border-sandstone bg-white shadow-card overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-sandstone bg-alabaster/70">
        <div className="flex items-center gap-2 min-w-0">
          <MapIcon className="w-4 h-4 text-terra-600 shrink-0" />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-ink truncate">Live Route Map</h3>
            <p className="text-[11px] text-stonewarm truncate">
              {ordered.length} stop{ordered.length === 1 ? '' : 's'}
              {totalDistanceKm > 0 ? ` · ${totalDistanceKm.toLocaleString('en-IN')} km` : ''}
              {totalTravelMinutes > 0 ? ` · ~${formatDurationMinutes(totalTravelMinutes)} transit` : ''}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {mapped.length > 0 && tileErrorCount <= 8 && (
            <div className="inline-flex rounded-lg border border-sandstone bg-linen p-0.5 text-[11px] font-medium">
              <button
                type="button"
                onClick={() => setViewMode('leaflet')}
                className={cn(
                  'px-2 py-0.5 rounded-md transition-colors',
                  effectiveMode === 'leaflet' ? 'bg-white text-ink shadow-sm' : 'text-stonewarm hover:text-ink'
                )}
              >
                Map
              </button>
              <button
                type="button"
                onClick={() => setViewMode('svg')}
                className={cn(
                  'px-2 py-0.5 rounded-md transition-colors',
                  effectiveMode === 'svg' ? 'bg-white text-ink shadow-sm' : 'text-stonewarm hover:text-ink'
                )}
              >
                Schematic
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="p-1.5 rounded-lg text-stonewarm hover:bg-linen hover:text-ink transition-colors"
            title={expanded ? 'Compact height' : 'Expand map'}
          >
            {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {effectiveMode === 'leaflet' ? (
        <div
          ref={containerRef}
          className={cn('w-full transition-all duration-200', expanded ? 'h-[420px]' : 'h-[270px]')}
        />
      ) : (
        <div
          className={cn(
            'relative w-full topo-bg flex items-center justify-center overflow-hidden',
            expanded ? 'h-[360px]' : 'h-[250px]'
          )}
        >
          {ordered.length === 0 ? (
            <div className="text-center text-xs text-stonewarm flex flex-col items-center gap-1.5">
              <Compass className="w-6 h-6 opacity-50" />
              <span>Add stops to visualize your journey</span>
            </div>
          ) : (
            <svg
              viewBox="0 0 460 240"
              className="w-full h-full"
              role="img"
              aria-label={`Route schematic showing ${ordered.length} stops: ${ordered.map((s) => s.name).join(' to ')}`}
            >
              <title>{`Route map: ${ordered.map((s) => s.name).join(' → ')}`}</title>
              {/* Subtle topographic rings */}
              <ellipse cx="230" cy="120" rx="190" ry="88" fill="none" stroke="#E8E3D9" strokeWidth="1" strokeDasharray="3 5" />
              <ellipse cx="230" cy="120" rx="125" ry="56" fill="none" stroke="#E8E3D9" strokeWidth="1" />

              {svgPoints.slice(0, -1).map((pt, i) => {
                const next = svgPoints[i + 1];
                const mode = TRAVEL_MODE_MAP[pt.stop.mode_to_next] ?? TRAVEL_MODE_MAP.car;
                const mx = (pt.x + next.x) / 2;
                const my = (pt.y + next.y) / 2;
                return (
                  <g key={`${pt.stop.id}-leg`}>
                    <line
                      x1={pt.x}
                      y1={pt.y}
                      x2={next.x}
                      y2={next.y}
                      stroke="#FFFFFF"
                      strokeWidth="6"
                      strokeLinecap="round"
                    />
                    <line
                      x1={pt.x}
                      y1={pt.y}
                      x2={next.x}
                      y2={next.y}
                      stroke={mode.color}
                      strokeWidth="2.8"
                      strokeDasharray={mode.dashArray}
                      strokeLinecap="round"
                    />
                    <rect
                      x={mx - 22}
                      y={my - 9}
                      width="44"
                      height="17"
                      rx="8.5"
                      fill="#FFFFFF"
                      stroke={mode.color}
                      strokeWidth="1"
                    />
                    <text
                      x={mx}
                      y={my + 3}
                      textAnchor="middle"
                      fontSize="8.5"
                      fontWeight="600"
                      fill={mode.color}
                    >
                      {mode.shortLabel}
                    </text>
                  </g>
                );
              })}

              {svgPoints.map((pt, idx) => {
                const isOrigin = idx === 0;
                const isDest = idx === svgPoints.length - 1 && svgPoints.length > 1;
                const isSel = pt.stop.id === selectedStopId;
                const fill = isOrigin ? '#0F766E' : isDest ? '#181715' : '#C85A32';
                const labelBelow = pt.y < 185;
                return (
                  <g
                    key={pt.stop.id}
                    className="cursor-pointer"
                    onClick={() => onSelectStop?.(pt.stop.id)}
                  >
                    {isSel && (
                      <circle cx={pt.x} cy={pt.y} r="18" fill={fill} fillOpacity="0.18" />
                    )}
                    <circle cx={pt.x} cy={pt.y} r="12" fill={fill} stroke="#FFFFFF" strokeWidth="2.5" />
                    <text
                      x={pt.x}
                      y={pt.y + 3.5}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fill="#FAF8F4"
                    >
                      {idx + 1}
                    </text>
                    <text
                      x={pt.x}
                      y={labelBelow ? pt.y + 25 : pt.y - 18}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="600"
                      fill="#181715"
                    >
                      {pt.stop.name.length > 16 ? `${pt.stop.name.slice(0, 15)}…` : pt.stop.name}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      )}

      {usedModes.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 px-4 py-2.5 border-t border-sandstone bg-alabaster/50 text-[11px] text-slatewarm">
          {usedModes.map((m) => (
            <span key={m.id} className="inline-flex items-center gap-1.5">
              <span
                className="inline-block w-4 h-0.5 rounded-full"
                style={{
                  backgroundColor: m.dashArray ? 'transparent' : m.color,
                  borderTop: m.dashArray ? `2.5px dashed ${m.color}` : undefined,
                }}
              />
              {m.shortLabel}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

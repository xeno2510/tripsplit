import React from 'react';
import { ChevronDown, Plus } from 'lucide-react';
import { formatDurationMinutes } from '../../lib/cities';
import { TRAVEL_MODES, type TravelModeMeta } from '../../lib/constants';
import type { Stop, TravelMode } from '../../types';
import { TravelModeIcon, cn } from '../ui';

interface LegConnectorProps {
  stop: Stop;
  nextStop: Stop;
  modeMeta: TravelModeMeta;
  isClosed: boolean;
  isOpen: boolean;
  onToggleMenu: () => void;
  onChangeMode: (stop: Stop, nextStop: Stop, mode: TravelMode) => Promise<void>;
  onInsertBetween: (stop: Stop, nextStop: Stop) => void;
}

/** Interactive leg connector between two consecutive route stops with mode selector & mid-route insert. */
export const LegConnector: React.FC<LegConnectorProps> = ({
  stop,
  nextStop,
  modeMeta,
  isClosed,
  isOpen,
  onToggleMenu,
  onChangeMode,
  onInsertBetween,
}) => (
  <div className="relative pl-7 py-2.5 flex flex-wrap items-center gap-2">
    <div
      aria-hidden="true"
      className="absolute left-[1.95rem] top-0 bottom-0 w-0.5"
      style={{
        borderLeft: `2.5px dashed ${modeMeta.color}`,
        opacity: 0.65,
      }}
    />

    <div className="relative ml-4">
      <button
        type="button"
        disabled={isClosed}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        onClick={onToggleMenu}
        style={{
          backgroundColor: modeMeta.bg,
          color: modeMeta.color,
          borderColor: `${modeMeta.color}40`,
        }}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all',
          !isClosed && 'hover:shadow-sm cursor-pointer'
        )}
      >
        <TravelModeIcon mode={stop.mode_to_next} className="w-3.5 h-3.5" />
        <span>{modeMeta.label}</span>
        {stop.distance_to_next_km && (
          <span className="opacity-75 font-mono text-[11px] tabular-nums">
            · {stop.distance_to_next_km} km
          </span>
        )}
        {stop.travel_minutes_to_next && (
          <span className="opacity-75 text-[11px]">
            · ~{formatDurationMinutes(stop.travel_minutes_to_next)}
          </span>
        )}
        {!isClosed && <ChevronDown className="w-3 h-3 opacity-70" aria-hidden="true" />}
      </button>

      {isOpen && !isClosed && (
        <div
          role="menu"
          className="absolute left-0 top-full mt-1.5 z-30 w-52 rounded-xl border border-sandstone bg-white p-1.5 shadow-elevated animate-slide-up"
        >
          <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-stonewarm">
            Mode to {nextStop.name}
          </div>
          {TRAVEL_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="menuitem"
              onClick={() => void onChangeMode(stop, nextStop, m.id)}
              className={cn(
                'w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors text-left',
                stop.mode_to_next === m.id
                  ? 'bg-linen text-ink font-semibold'
                  : 'text-slatewarm hover:bg-alabaster hover:text-ink'
              )}
            >
              <span
                className="flex h-5 w-5 items-center justify-center rounded-md"
                style={{ backgroundColor: m.bg, color: m.color }}
              >
                <TravelModeIcon mode={m.id} className="w-3 h-3" />
              </span>
              <span className="flex-1">{m.label}</span>
              {stop.mode_to_next === m.id && (
                <span className="text-[10px] text-terra-600 font-bold" aria-hidden="true">
                  ✓
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>

    {!isClosed && (
      <button
        type="button"
        onClick={() => onInsertBetween(stop, nextStop)}
        className="inline-flex items-center gap-1 rounded-full border border-dashed border-sanddark bg-white/80 px-2.5 py-1 text-[11px] font-medium text-stonewarm hover:border-terra-400 hover:bg-terra-50 hover:text-terra-700 transition-colors"
      >
        <Plus className="w-3 h-3" aria-hidden="true" />
        Insert stop
      </button>
    )}
  </div>
);

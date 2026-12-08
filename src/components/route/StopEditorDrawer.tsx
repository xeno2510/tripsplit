import React from 'react';
import { AlertTriangle, MapPin } from 'lucide-react';
import type { CityGuide } from '../../lib/cities';
import { TRAVEL_MODES } from '../../lib/constants';
import type { Stop, TravelMode } from '../../types';
import { Button, Drawer, TravelModeIcon, cn } from '../ui';

interface StopEditorDrawerProps {
  open: boolean;
  editingStop: Stop | null;
  betweenLabel?: string;
  conflictMsg: string | null;
  saving: boolean;
  formName: string;
  formMode: TravelMode;
  formArrival: string;
  formDeparture: string;
  formDuration: string;
  formNotes: string;
  showSuggestions: boolean;
  suggestions: CityGuide[];
  onClose: () => void;
  onReloadLatest: () => Promise<void>;
  onSave: (e: React.FormEvent, forceOverwrite?: boolean) => Promise<void>;
  onNameChange: (name: string) => void;
  onPickSuggestion: (city: CityGuide) => void;
  onShowSuggestionsChange: (show: boolean) => void;
  onModeChange: (mode: TravelMode) => void;
  onArrivalChange: (val: string) => void;
  onDepartureChange: (val: string) => void;
  onDurationChange: (val: string) => void;
  onNotesChange: (val: string) => void;
}

/** Slide-over form drawer for inserting or editing a route stop with optimistic conflict handling. */
export const StopEditorDrawer: React.FC<StopEditorDrawerProps> = ({
  open,
  editingStop,
  betweenLabel,
  conflictMsg,
  saving,
  formName,
  formMode,
  formArrival,
  formDeparture,
  formDuration,
  formNotes,
  showSuggestions,
  suggestions,
  onClose,
  onReloadLatest,
  onSave,
  onNameChange,
  onPickSuggestion,
  onShowSuggestionsChange,
  onModeChange,
  onArrivalChange,
  onDepartureChange,
  onDurationChange,
  onNotesChange,
}) => (
  <Drawer
    open={open}
    onClose={onClose}
    title={editingStop ? `Edit Stop · ${editingStop.name}` : 'Add Route Stop'}
    subtitle={
      editingStop
        ? `Version v${editingStop.version ?? 1} · protected against concurrent overwrites`
        : betweenLabel
          ? `Inserting ${betweenLabel}`
          : 'Synced immediately with every trip member'
    }
  >
    <form onSubmit={(e) => void onSave(e)} className="space-y-4">
      {conflictMsg && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 space-y-2"
        >
          <div className="flex items-start gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>Simultaneous Edit Detected</span>
          </div>
          <p>{conflictMsg}</p>
          <div className="flex gap-2">
            <Button type="button" size="xs" variant="secondary" onClick={() => void onReloadLatest()}>
              Reload Latest
            </Button>
            <Button
              type="button"
              size="xs"
              variant="primary"
              onClick={(e) => void onSave(e, true)}
            >
              Overwrite with Mine
            </Button>
          </div>
        </div>
      )}

      <div className="relative">
        <label htmlFor="stop-editor-name" className="block text-xs font-semibold text-ink mb-1">
          Stop / City Name *
        </label>
        <div className="relative">
          <MapPin
            className="w-4 h-4 text-stonewarm absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            id="stop-editor-name"
            type="text"
            required
            maxLength={100}
            value={formName}
            onFocus={() => onShowSuggestionsChange(true)}
            onBlur={() => setTimeout(() => onShowSuggestionsChange(false), 180)}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="e.g., Ajmer, Jodhpur, Rishikesh, Pondicherry..."
            className="w-full rounded-xl border border-sandstone bg-alabaster pl-9 pr-3 py-2.5 text-sm text-ink placeholder:text-stonewarm/70 focus:border-terra-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-terra-500/20"
          />
        </div>
        {showSuggestions && suggestions.length > 0 && (
          <div className="absolute left-0 right-0 top-full mt-1 z-20 rounded-xl border border-sandstone bg-white shadow-elevated overflow-hidden">
            {suggestions.map((c) => (
              <button
                key={c.name}
                type="button"
                onMouseDown={() => onPickSuggestion(c)}
                className="w-full flex items-center justify-between px-3 py-2 text-left text-xs hover:bg-terra-50 transition-colors"
              >
                <span className="font-semibold text-ink">{c.name}</span>
                <span className="text-stonewarm text-[11px]">{c.region}</span>
              </button>
            ))}
          </div>
        )}
        <p className="mt-1 text-[11px] text-stonewarm">
          Auto-geocodes 40+ built-in destinations plus any custom town via OpenStreetMap.
        </p>
      </div>

      <div>
        <span id="stop-editor-mode-lbl" className="block text-xs font-semibold text-ink mb-1.5">
          Travel Mode to Next Stop
        </span>
        <div
          role="group"
          aria-labelledby="stop-editor-mode-lbl"
          className="grid grid-cols-2 sm:grid-cols-3 gap-2"
        >
          {TRAVEL_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={formMode === m.id}
              onClick={() => onModeChange(m.id)}
              className={cn(
                'flex items-center gap-2 rounded-xl border px-2.5 py-2 text-xs font-medium transition-all text-left',
                formMode === m.id
                  ? 'border-terra-500 bg-terra-50 text-terra-800 shadow-sm'
                  : 'border-sandstone bg-white text-slatewarm hover:bg-alabaster'
              )}
            >
              <TravelModeIcon mode={m.id} className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{m.shortLabel}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="stop-editor-arrival" className="block text-xs font-semibold text-ink mb-1">
            Planned Arrival
          </label>
          <input
            id="stop-editor-arrival"
            type="datetime-local"
            value={formArrival}
            onChange={(e) => onArrivalChange(e.target.value)}
            className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs text-ink focus:border-terra-500 focus:bg-white focus:outline-none"
          />
        </div>
        <div>
          <label
            htmlFor="stop-editor-departure"
            className="block text-xs font-semibold text-ink mb-1"
          >
            Planned Departure
          </label>
          <input
            id="stop-editor-departure"
            type="datetime-local"
            value={formDeparture}
            onChange={(e) => onDepartureChange(e.target.value)}
            className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs text-ink focus:border-terra-500 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label htmlFor="stop-editor-duration" className="block text-xs font-semibold text-ink mb-1">
          Duration of Stay
        </label>
        <input
          id="stop-editor-duration"
          type="text"
          maxLength={60}
          value={formDuration}
          onChange={(e) => onDurationChange(e.target.value)}
          placeholder="e.g., 2 nights, 4 hrs stopover, Day trip"
          className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-sm text-ink focus:border-terra-500 focus:bg-white focus:outline-none"
        />
      </div>

      <div>
        <label htmlFor="stop-editor-notes" className="block text-xs font-semibold text-ink mb-1">
          Shared Notes (trains, hotels, landmarks)
        </label>
        <textarea
          id="stop-editor-notes"
          rows={3}
          maxLength={500}
          value={formNotes}
          onChange={(e) => onNotesChange(e.target.value)}
          placeholder="e.g., Visit Amer Fort before 9 AM, hotel booking #RAJ892..."
          className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-sm text-ink focus:border-terra-500 focus:bg-white focus:outline-none resize-none"
        />
      </div>

      <div className="flex items-center justify-end gap-2 pt-3 border-t border-sandstone">
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? 'Saving…' : editingStop ? 'Save Changes' : 'Add to Route'}
        </Button>
      </div>
    </form>
  </Drawer>
);

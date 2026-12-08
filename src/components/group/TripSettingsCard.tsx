import React from 'react';
import { Lock, RotateCcw, Settings, Unlock } from 'lucide-react';
import { CURRENCIES } from '../../lib/constants';
import type { Trip } from '../../types';
import { Badge, Button } from '../ui';

interface TripSettingsCardProps {
  trip: Trip;
  isAdmin: boolean;
  isClosed: boolean;
  setName: string;
  setStart: string;
  setEnd: string;
  setCurrency: string;
  setBudget: string;
  setDesc: string;
  savingSettings: boolean;
  resettingDemo: boolean;
  onNameChange: (v: string) => void;
  onStartChange: (v: string) => void;
  onEndChange: (v: string) => void;
  onCurrencyChange: (v: string) => void;
  onBudgetChange: (v: string) => void;
  onDescChange: (v: string) => void;
  onSaveSettings: (e: React.FormEvent) => Promise<void>;
  onReopen: () => Promise<void>;
  onOpenCloseModal: () => void;
  onResetDemo: () => Promise<void>;
}

/** Admin trip settings form supporting dates, base currency, budget, close/reopen, and demo reset. */
export const TripSettingsCard: React.FC<TripSettingsCardProps> = ({
  trip,
  isAdmin,
  isClosed,
  setName,
  setStart,
  setEnd,
  setCurrency,
  setBudget,
  setDesc,
  savingSettings,
  resettingDemo,
  onNameChange,
  onStartChange,
  onEndChange,
  onCurrencyChange,
  onBudgetChange,
  onDescChange,
  onSaveSettings,
  onReopen,
  onOpenCloseModal,
  onResetDemo,
}) => (
  <div className="rounded-2xl border border-sandstone bg-white p-5 shadow-card space-y-4">
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <Settings className="w-4 h-4 text-terra-600" aria-hidden="true" />
        <h3 className="font-display text-lg font-semibold text-ink">Trip Settings</h3>
      </div>
      {!isAdmin && <Badge tone="neutral">Admin only · switch role to edit</Badge>}
    </div>

    <form onSubmit={(e) => void onSaveSettings(e)} className="space-y-3">
      <div>
        <label htmlFor="settings-trip-name" className="block text-xs font-semibold text-ink mb-1">
          Trip Name
        </label>
        <input
          id="settings-trip-name"
          type="text"
          maxLength={100}
          disabled={!isAdmin}
          value={setName}
          onChange={(e) => onNameChange(e.target.value)}
          className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-sm text-ink disabled:opacity-60"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="settings-start-date" className="block text-xs font-semibold text-ink mb-1">
            Start Date
          </label>
          <input
            id="settings-start-date"
            type="date"
            disabled={!isAdmin}
            value={setStart}
            onChange={(e) => onStartChange(e.target.value)}
            className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs font-mono text-ink disabled:opacity-60"
          />
        </div>
        <div>
          <label htmlFor="settings-end-date" className="block text-xs font-semibold text-ink mb-1">
            End Date
          </label>
          <input
            id="settings-end-date"
            type="date"
            disabled={!isAdmin}
            value={setEnd}
            onChange={(e) => onEndChange(e.target.value)}
            className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs font-mono text-ink disabled:opacity-60"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="settings-currency" className="block text-xs font-semibold text-ink mb-1">
            Base Currency
          </label>
          <select
            id="settings-currency"
            disabled={!isAdmin}
            value={setCurrency}
            onChange={(e) => onCurrencyChange(e.target.value)}
            className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs text-ink disabled:opacity-60"
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({c.symbol}) — {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="settings-budget" className="block text-xs font-semibold text-ink mb-1">
            Target Group Budget ({setCurrency})
          </label>
          <input
            id="settings-budget"
            type="text"
            inputMode="decimal"
            maxLength={16}
            disabled={!isAdmin}
            value={setBudget}
            onChange={(e) => onBudgetChange(e.target.value)}
            placeholder="Optional"
            className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs font-mono text-ink disabled:opacity-60"
          />
        </div>
      </div>

      <div>
        <label htmlFor="settings-description" className="block text-xs font-semibold text-ink mb-1">
          Trip Description
        </label>
        <textarea
          id="settings-description"
          rows={2}
          maxLength={400}
          disabled={!isAdmin}
          value={setDesc}
          onChange={(e) => onDescChange(e.target.value)}
          className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs text-ink disabled:opacity-60 resize-none"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-sandstone">
        <div className="flex flex-wrap items-center gap-2">
          {isAdmin &&
            (isClosed ? (
              <Button type="button" size="sm" variant="secondary" onClick={() => void onReopen()}>
                <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                Reopen Trip
              </Button>
            ) : (
              <Button type="button" size="sm" variant="secondary" onClick={onOpenCloseModal}>
                <Lock className="w-3.5 h-3.5 text-terra-600" aria-hidden="true" />
                Close &amp; Settle Trip
              </Button>
            ))}
          {(trip.demo_slug === 'rajasthan-demo' || trip.demo_slug === 'goa-demo') && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={resettingDemo}
              onClick={() => void onResetDemo()}
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              {resettingDemo ? 'Resetting…' : 'Reset Demo Data'}
            </Button>
          )}
        </div>
        {isAdmin && (
          <Button type="submit" size="sm" disabled={savingSettings}>
            {savingSettings ? 'Saving…' : 'Save Settings'}
          </Button>
        )}
      </div>
    </form>
  </div>
);

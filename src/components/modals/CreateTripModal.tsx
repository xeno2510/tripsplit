import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { createTrip } from '../../lib/api';
import { CURRENCIES, TRAVEL_MODES } from '../../lib/constants';
import { isoToLocalDate, parseMoneyToMinor } from '../../lib/math';
import type { TravelMode } from '../../types';
import { Button, Modal, TravelModeIcon, cn } from '../ui';

/* ===================== CREATE TRIP MODAL ===================== */
export const CreateTripModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onCreated: (tripId: string) => void;
  onToast: (tone: 'success' | 'error' | 'info', msg: string) => void;
}> = ({ open, onClose, onCreated, onToast }) => {
  const today = isoToLocalDate(new Date().toISOString());
  const defaultEnd = isoToLocalDate(new Date(Date.now() + 4 * 86400000).toISOString());

  const [name, setName] = useState('');
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [intermediates, setIntermediates] = useState<string[]>([]);
  const [interInput, setInterInput] = useState('');
  const [defaultMode, setDefaultMode] = useState<TravelMode>('car');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(defaultEnd);
  const [currency, setCurrency] = useState('INR');
  const [budget, setBudget] = useState('');
  const [creatorName, setCreatorName] = useState('');
  const [creatorUpi, setCreatorUpi] = useState('');
  const [creating, setCreating] = useState(false);

  const addIntermediate = () => {
    const v = interInput.trim();
    if (!v) return;
    setIntermediates((prev) => [...prev, v]);
    setInterInput('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !origin.trim() || !destination.trim() || !creatorName.trim()) {
      onToast('error', 'Please fill in trip name, origin, destination, and your name.');
      return;
    }
    setCreating(true);
    try {
      const extra = interInput.trim() ? [...intermediates, interInput.trim()] : intermediates;
      const budgetCents = budget.trim() ? parseMoneyToMinor(budget, currency) : null;
      const { trip } = await createTrip({
        name,
        origin,
        destination,
        intermediateStops: extra,
        startDate,
        endDate,
        currency,
        budgetCents: budgetCents && budgetCents > 0 ? budgetCents : null,
        creatorName,
        creatorUpi,
        defaultMode,
      });
      onToast('success', `Trip "${trip.name}" created! Invite code: ${trip.join_code}`);
      onClose();
      onCreated(trip.id);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to create trip.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create a New Group Trip"
      subtitle="You’ll be the Trip Admin and get an instant shareable invite link + QR code"
      maxWidth="lg"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label htmlFor="createtr-trip-name-43" className="block text-xs font-semibold text-ink mb-1">Trip Name *</label>
            <input id="createtr-trip-name-43"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Himachal Winter Road Trip, Kerala Backwaters..."
              className="w-full rounded-xl border border-sandstone bg-alabaster px-3.5 py-2.5 text-sm text-ink focus:border-terra-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="createtr-origin-42" className="block text-xs font-semibold text-ink mb-1">Origin *</label>
            <input id="createtr-origin-42"
              type="text"
              required
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              placeholder="e.g., Delhi, Patna, Mumbai"
              className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-sm text-ink focus:border-terra-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="createtr-final-destination-41" className="block text-xs font-semibold text-ink mb-1">Final Destination *</label>
            <input id="createtr-final-destination-41"
              type="text"
              required
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="e.g., Manali, Udaipur, Darjeeling"
              className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-sm text-ink focus:border-terra-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Optional Intermediate Stops right at creation! */}
        <div>
          <label htmlFor="createtr-intermediate-stops-optio-40" className="block text-xs font-semibold text-ink mb-1">
            Intermediate Stops <span className="font-normal text-stonewarm">(optional — you can also insert anytime)</span>
          </label>
          <div className="flex gap-2">
            <input id="createtr-intermediate-stops-optio-40"
              type="text"
              value={interInput}
              onChange={(e) => setInterInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addIntermediate();
                }
              }}
              placeholder="Add stopover (e.g., Jaipur, Shimla)..."
              className="flex-1 rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs text-ink focus:border-terra-500 focus:bg-white focus:outline-none"
            />
            <Button type="button" size="sm" variant="secondary" onClick={addIntermediate}>
              <Plus className="w-3.5 h-3.5" />
              Add
            </Button>
          </div>
          {intermediates.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {intermediates.map((st, idx) => (
                <span
                  key={`${st}-${idx}`}
                  className="inline-flex items-center gap-1 rounded-full bg-terra-50 border border-terra-200 px-2.5 py-0.5 text-xs font-medium text-terra-800"
                >
                  {idx + 1}. {st}
                  <button
                    type="button"
                    onClick={() => setIntermediates((prev) => prev.filter((_, i) => i !== idx))}
                    className="hover:text-rose-700"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Default Travel Mode */}
        <div>
          <span id="createtr-default-travel-mode-cust-39" className="block text-xs font-semibold text-ink mb-1.5">
            Default Travel Mode <span className="font-normal text-stonewarm">(customizable per leg after)</span>
          </span>
          <div role="group" aria-labelledby="createtr-default-travel-mode-cust-39" className="flex flex-wrap gap-1.5">
            {TRAVEL_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setDefaultMode(m.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                  defaultMode === m.id
                    ? 'border-terra-500 bg-terra-50 text-terra-800 font-semibold'
                    : 'border-sandstone bg-white text-slatewarm hover:bg-alabaster'
                )}
              >
                <TravelModeIcon mode={m.id} className="w-3.5 h-3.5" />
                {m.shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label htmlFor="createtr-start-date-38" className="block text-xs font-semibold text-ink mb-1">Start Date</label>
            <input id="createtr-start-date-38"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-xl border border-sandstone bg-alabaster px-2.5 py-2 text-xs font-mono text-ink"
            />
          </div>
          <div>
            <label htmlFor="createtr-end-date-37" className="block text-xs font-semibold text-ink mb-1">End Date</label>
            <input id="createtr-end-date-37"
              type="date"
              value={endDate}
              min={startDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-xl border border-sandstone bg-alabaster px-2.5 py-2 text-xs font-mono text-ink"
            />
          </div>
          <div>
            <label htmlFor="createtr-currency-36" className="block text-xs font-semibold text-ink mb-1">Currency</label>
            <select id="createtr-currency-36"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full rounded-xl border border-sandstone bg-alabaster px-2.5 py-2 text-xs text-ink"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="createtr-budget-opt-35" className="block text-xs font-semibold text-ink mb-1">Budget (opt.)</label>
            <input id="createtr-budget-opt-35"
              type="text"
              inputMode="decimal"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              placeholder="25000"
              className="w-full rounded-xl border border-sandstone bg-alabaster px-2.5 py-2 text-xs font-mono text-ink"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-sandstone">
          <div>
            <label htmlFor="createtr-your-name-trip-admin-34" className="block text-xs font-semibold text-ink mb-1">Your Name (Trip Admin) *</label>
            <input id="createtr-your-name-trip-admin-34"
              type="text"
              required
              value={creatorName}
              onChange={(e) => setCreatorName(e.target.value)}
              placeholder="e.g., Aman Sharma"
              className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-sm text-ink focus:border-terra-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="createtr-your-upi-id-optional-33" className="block text-xs font-semibold text-ink mb-1">Your UPI ID (optional)</label>
            <input id="createtr-your-upi-id-optional-33"
              type="text"
              value={creatorUpi}
              onChange={(e) => setCreatorUpi(e.target.value)}
              placeholder="aman@okaxis"
              className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs font-mono text-ink focus:border-terra-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-sandstone">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={creating}>
            {creating ? 'Creating Trip…' : 'Create Trip & Get Invite Link'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { formatMoney } from '../../lib/math';
import type { Trip } from '../../types';
import { Button, Modal } from '../ui';

/* ===================== CLOSE TRIP MODAL ===================== */
export const CloseTripModal: React.FC<{
  open: boolean;
  onClose: () => void;
  trip: Trip;
  totalCents: number;
  transferCount: number;
  onConfirmClose: () => Promise<void>;
}> = ({ open, onClose, trip, totalCents, transferCount, onConfirmClose }) => {
  const [busy, setBusy] = useState(false);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Close Trip & Finalize Report"
      subtitle="Locks route & expense edits and publishes the final settlement analysis"
      maxWidth="sm"
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-terra-200 bg-terra-50/70 p-4 space-y-2 text-xs text-ink">
          <div className="flex justify-between">
            <span className="text-slatewarm">Total trip cost</span>
            <strong className="font-mono tabular-nums">{formatMoney(totalCents, trip.currency)}</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slatewarm">Pending settlement transfers</span>
            <strong className="font-mono tabular-nums">{transferCount}</strong>
          </div>
        </div>
        <p className="text-xs text-stonewarm leading-relaxed">
          Members can still record settlement payments, scan UPI QR codes, and export PDF/CSV reports. As Trip Admin, you can reopen the trip anytime if a forgotten bill shows up.
        </p>
        <div className="flex justify-end gap-2 pt-2 border-t border-sandstone">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirmClose();
                onClose();
              } finally {
                setBusy(false);
              }
            }}
          >
            <Lock className="w-3.5 h-3.5" />
            {busy ? 'Closing…' : 'Close Trip & View Report'}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

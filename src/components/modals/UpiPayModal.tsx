import React, { useEffect, useState } from 'react';
import { ArrowRight, Copy, ExternalLink } from 'lucide-react';
import { formatMoney } from '../../lib/math';
import { buildUpiUri, generateQrDataUrl } from '../../lib/qr';
import { isValidUpiId } from '../../lib/sanitize';
import type { Member, Transfer, Trip } from '../../types';
import { Button, Modal } from '../ui';

/* ===================== UPI PAY QR MODAL ===================== */
export const UpiPayModal: React.FC<{
  open: boolean;
  onClose: () => void;
  transfer: Transfer | null;
  trip: Trip;
  members: Member[];
  onToast: (tone: 'success' | 'error' | 'info', msg: string) => void;
}> = ({ open, onClose, transfer, trip, members, onToast }) => {
  const from = members.find((m) => m.id === transfer?.fromId);
  const to = members.find((m) => m.id === transfer?.toId);
  const [customUpi, setCustomUpi] = useState('');
  const [qrUrl, setQrUrl] = useState('');

  useEffect(() => {
    setCustomUpi(to?.upi_id ?? '');
  }, [to?.upi_id, open]);

  const activeUpi = customUpi.trim();
  const upiValid = activeUpi.length > 0 && isValidUpiId(activeUpi);
  const upiUri =
    transfer && upiValid
      ? buildUpiUri({
          upiId: activeUpi,
          payeeName: to?.name ?? 'TripSplit Member',
          amountCents: transfer.amountCents,
          note: `TripSplit: ${trip.name}`,
        })
      : '';

  useEffect(() => {
    if (!open || !upiUri) {
      setQrUrl('');
      return;
    }
    void generateQrDataUrl(upiUri, 240).then(setQrUrl).catch(() => setQrUrl(''));
  }, [open, upiUri]);

  return (
    <Modal
      open={open && Boolean(transfer)}
      onClose={onClose}
      title="Instant UPI Settlement QR"
      subtitle="Scan with GPay, PhonePe, Paytm, or BHIM"
      maxWidth="sm"
    >
      {transfer && (
        <div className="space-y-4 text-center">
          <div className="rounded-xl border border-sandstone bg-alabaster px-4 py-3">
            <div className="text-xs text-stonewarm flex items-center justify-center gap-1.5">
              <span>{from?.name}</span>
              <ArrowRight className="w-3.5 h-3.5 text-terra-600" />
              <strong className="text-ink">{to?.name}</strong>
            </div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-ink">
              {formatMoney(transfer.amountCents, 'INR', { alwaysShowDecimals: true })}
            </div>
          </div>

          <div className="text-left">
            <label htmlFor="upipaymo-recipient-upi-id-44" className="block text-[11px] font-semibold text-stonewarm mb-1">
              Recipient UPI ID
            </label>
            <div className="flex gap-1.5">
              <input id="upipaymo-recipient-upi-id-44"
                type="text"
                value={customUpi}
                onChange={(e) => setCustomUpi(e.target.value)}
                placeholder="Enter payee UPI ID (e.g. name@okaxis)"
                className="flex-1 rounded-xl border border-sandstone bg-white px-3 py-2 text-xs font-mono text-ink"
              />
              {activeUpi && (
                <Button
                  size="xs"
                  variant="secondary"
                  onClick={async () => {
                    await navigator.clipboard.writeText(activeUpi);
                    onToast('success', `Copied ${activeUpi}`);
                  }}
                >
                  <Copy className="w-3 h-3" />
                </Button>
              )}
            </div>
          </div>

          {qrUrl ? (
            <div className="mx-auto inline-block rounded-2xl border border-sandstone bg-white p-3 shadow-sm">
              <img src={qrUrl} alt="UPI Payment QR" className="w-48 h-48" />
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-sanddark bg-alabaster px-4 py-8 text-xs text-stonewarm">
              Enter {to?.name?.split(' ')[0]}’s UPI ID above (or save it in the Group tab) to generate a live scannable QR code.
            </div>
          )}

          {upiUri && (
            <a
              href={upiUri}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-tealdeep-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-tealdeep-700 transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              Open in UPI App
            </a>
          )}
        </div>
      )}
    </Modal>
  );
};

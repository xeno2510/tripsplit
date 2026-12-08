import React, { useEffect, useState } from 'react';
import { Copy, Share2 } from 'lucide-react';
import { generateQrDataUrl } from '../../lib/qr';
import type { Trip } from '../../types';
import { Button, Modal } from '../ui';

/* ===================== INVITE / QR MODAL ===================== */
export const InviteModal: React.FC<{
  open: boolean;
  onClose: () => void;
  trip: Trip;
  onToast: (tone: 'success' | 'error' | 'info', msg: string) => void;
}> = ({ open, onClose, trip, onToast }) => {
  const [qrUrl, setQrUrl] = useState<string>('');
  const joinUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/join/${trip.join_code}`
      : `/join/${trip.join_code}`;

  useEffect(() => {
    if (!open) return;
    void generateQrDataUrl(joinUrl, 240).then(setQrUrl).catch(() => setQrUrl(''));
  }, [open, joinUrl]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Invite Friends to This Trip"
      subtitle="Late joiners automatically get excluded from earlier expenses"
      maxWidth="sm"
    >
      <div className="space-y-4 text-center">
        {qrUrl && (
          <div className="mx-auto inline-block rounded-2xl border border-sandstone bg-white p-3 shadow-sm">
            <img src={qrUrl} alt={`QR code to join ${trip.name}`} className="w-48 h-48" />
          </div>
        )}

        <div className="rounded-xl border border-sandstone bg-alabaster p-3">
          <div className="text-[10px] font-bold uppercase tracking-wider text-stonewarm">
            Join Code
          </div>
          <div className="mt-0.5 font-mono text-2xl font-bold tracking-[0.2em] text-ink">
            {trip.join_code}
          </div>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-sandstone bg-white px-3 py-2 text-left">
          <span className="text-xs font-mono text-slatewarm truncate flex-1">{joinUrl}</span>
          <Button
            size="xs"
            variant="secondary"
            onClick={async () => {
              await navigator.clipboard.writeText(joinUrl);
              onToast('success', 'Invite link copied!');
            }}
          >
            <Copy className="w-3 h-3" />
            Copy
          </Button>
        </div>

        <div className="flex gap-2">
          <Button
            variant="teal"
            className="flex-1"
            onClick={() => {
              const msg = `Join our trip "${trip.name}" on TripSplit!\nCode: ${trip.join_code}\nLink: ${joinUrl}`;
              window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
            }}
          >
            <Share2 className="w-4 h-4" />
            Share on WhatsApp
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </Modal>
  );
};

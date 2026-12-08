import React from 'react';
import { Activity, Copy, QrCode } from 'lucide-react';
import { formatDateTime } from '../../lib/math';
import type { ActivityLog, Trip } from '../../types';
import { Badge, Button } from '../ui';

interface GroupActivityCardProps {
  trip: Trip;
  shareLink: string;
  activity: ActivityLog[];
  onOpenInvite: () => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

/** Sticky right-column panel showing the shareable trip invite card and real-time activity audit log. */
export const GroupActivityCard: React.FC<GroupActivityCardProps> = ({
  trip,
  shareLink,
  activity,
  onOpenInvite,
  onToast,
}) => (
  <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
    {/* Invite Card */}
    <div className="rounded-2xl border border-terra-200 bg-gradient-to-br from-terra-50 via-white to-linen p-5 shadow-card space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-terra-700">
          Invite Code
        </span>
        <Badge tone="teal">Join anytime</Badge>
      </div>
      <div className="flex items-center justify-between gap-2 rounded-xl border border-sandstone bg-white px-4 py-3">
        <span className="font-mono text-2xl font-bold tracking-widest text-ink">
          {trip.join_code}
        </span>
        <Button
          size="xs"
          variant="secondary"
          onClick={async () => {
            await navigator.clipboard.writeText(trip.join_code);
            onToast('success', `Copied join code ${trip.join_code}`);
          }}
        >
          <Copy className="w-3 h-3" aria-hidden="true" />
          Copy
        </Button>
      </div>
      <p className="text-xs text-slatewarm leading-relaxed">
        Anyone joining via this link gets their exact join date &amp; time logged so earlier expenses won’t charge them automatically.
      </p>
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="secondary"
          className="flex-1"
          onClick={async () => {
            await navigator.clipboard.writeText(shareLink);
            onToast('success', 'Shareable invite link copied!');
          }}
        >
          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          Copy Link
        </Button>
        <Button size="sm" className="flex-1" onClick={onOpenInvite}>
          <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
          Show QR Code
        </Button>
      </div>
    </div>

    {/* Live Activity Feed */}
    <div className="rounded-2xl border border-sandstone bg-white p-5 shadow-card space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-tealdeep-600" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-ink">Live Activity Audit Log</h3>
        </div>
        <span className="text-[11px] text-stonewarm">{activity.length} events</span>
      </div>

      <div className="max-h-[420px] overflow-y-auto pr-1 space-y-2.5">
        {activity.length === 0 ? (
          <p className="text-xs text-stonewarm text-center py-6">No activity recorded yet.</p>
        ) : (
          activity.map((ev) => (
            <div
              key={ev.id}
              className="flex items-start gap-2.5 text-xs border-l-2 border-sandstone pl-3 py-0.5"
            >
              <div className="flex-1 min-w-0">
                <p className="text-slatewarm leading-snug">
                  <strong className="font-semibold text-ink">{ev.actor_name}</strong>{' '}
                  {ev.summary}
                </p>
                <span className="text-[10px] text-stonewarm">
                  {formatDateTime(ev.created_at)}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  </div>
);

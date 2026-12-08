import { supabase } from './supabase';
import type { PresencePeer } from '../types';

export type SyncStatus = 'connecting' | 'live' | 'offline';

export interface RealtimeCallbacks {
  onDataChange: () => void;
  onPresenceChange: (peers: PresencePeer[]) => void;
  onStatusChange: (status: SyncStatus) => void;
}

export interface TripRealtimeSubscription {
  updatePresence: (next: PresencePeer) => Promise<void>;
  unsubscribe: () => void;
}

const REFRESH_DEBOUNCE_MS = 180;

/**
 * Subscribes to Supabase Realtime PostgreSQL CDC changes across all 8 trip tables
 * and tracks live online collaborator Presence avatars in a single multiplexed room.
 */
export function subscribeToTripRealtime(
  tripId: string,
  me: PresencePeer | null,
  callbacks: RealtimeCallbacks
): TripRealtimeSubscription {
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  const triggerRefresh = () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      callbacks.onDataChange();
    }, REFRESH_DEBOUNCE_MS);
  };

  callbacks.onStatusChange('connecting');

  const channel = supabase
    .channel(`tripsplit-room-${tripId}`, {
      config: {
        presence: {
          key: me?.memberId || `guest-${Math.random().toString(36).slice(2, 8)}`,
        },
      },
    })
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'trips', filter: `id=eq.${tripId}` },
      triggerRefresh
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'members', filter: `trip_id=eq.${tripId}` },
      triggerRefresh
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'stops', filter: `trip_id=eq.${tripId}` },
      triggerRefresh
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'expenses', filter: `trip_id=eq.${tripId}` },
      triggerRefresh
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'expense_splits' },
      triggerRefresh
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'settlement_payments', filter: `trip_id=eq.${tripId}` },
      triggerRefresh
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'checklist_items', filter: `trip_id=eq.${tripId}` },
      triggerRefresh
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'activity_logs', filter: `trip_id=eq.${tripId}` },
      triggerRefresh
    )
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState<PresencePeer>();
      const unique = new Map<string, PresencePeer>();
      Object.values(state).forEach((entries) => {
        entries.forEach((peer) => {
          if (peer && peer.memberId) unique.set(peer.memberId, peer);
        });
      });
      callbacks.onPresenceChange(Array.from(unique.values()));
    })
    .subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        callbacks.onStatusChange('live');
        if (me) {
          try {
            await channel.track(me);
          } catch {
            // Presence failure must never interrupt trip data access
          }
        }
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        callbacks.onStatusChange('offline');
      }
    });

  return {
    updatePresence: async (next: PresencePeer) => {
      try {
        await channel.track(next);
      } catch {
        // Ignore transient disconnect
      }
    },
    unsubscribe: () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      void supabase.removeChannel(channel);
    },
  };
}

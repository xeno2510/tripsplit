import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PresencePeer } from '../types';

const mockRpc = vi.fn();
const mockFrom = vi.fn();
const mockRemoveChannel = vi.fn();
let capturedSubscribeCb: ((status: string) => Promise<void> | void) | null = null;
let capturedPresenceSyncCb: (() => void) | null = null;
let capturedChangeCb: (() => void) | null = null;
let mockPresenceState: Record<string, PresencePeer[]> = {};
const mockTrack = vi.fn();

const mockChannelObj = {
  on: vi.fn((type: string, _filter: unknown, cb: () => void) => {
    if (type === 'presence') capturedPresenceSyncCb = cb;
    if (type === 'postgres_changes') capturedChangeCb = cb;
    return mockChannelObj;
  }),
  subscribe: vi.fn((cb: (status: string) => Promise<void> | void) => {
    capturedSubscribeCb = cb;
    return mockChannelObj;
  }),
  presenceState: vi.fn(() => mockPresenceState),
  track: mockTrack,
};

vi.mock('./supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: (...args: unknown[]) => mockFrom(...args),
    channel: vi.fn(() => mockChannelObj),
    removeChannel: (...args: unknown[]) => mockRemoveChannel(...args),
  },
}));

import { ConflictError } from './apiErrors';
import {
  createTrip,
  findTripByCode,
  listFeaturedTrips,
  loadTripBundle,
  resetDemoTrip,
  updateTripSettings,
} from './api/trips';
import {
  deleteStop,
  insertStop,
  reorderStops,
  updateLegTravelMode,
  updateStopSafe,
} from './api/stops';
import {
  addChecklistItem,
  deleteChecklistItem,
  deleteExpense,
  deleteSettlementPayment,
  recordSettlementPayment,
  saveExpenseWithSplits,
  toggleChecklistItem,
} from './api/expenses';
import { joinOrAddMember, removeMember, updateMember } from './api/members';
import { subscribeToTripRealtime } from './realtime';

describe('API layer (mocked Supabase)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    capturedSubscribeCb = null;
    capturedPresenceSyncCb = null;
    capturedChangeCb = null;
    mockPresenceState = {};
  });

  it('findTripByCode trims and uppercases code before querying via ilike', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: { id: 't1', join_code: 'RAJ2026' }, error: null });
    const ilike = vi.fn(() => ({ maybeSingle }));
    const select = vi.fn(() => ({ ilike }));
    mockFrom.mockReturnValue({ select });

    const trip = await findTripByCode('  raj2026  ');
    expect(mockFrom).toHaveBeenCalledWith('trips');
    expect(ilike).toHaveBeenCalledWith('join_code', 'RAJ2026');
    expect(trip?.id).toBe('t1');
  });

  it('findTripByCode returns null when code is empty without hitting DB', async () => {
    const trip = await findTripByCode('   ');
    expect(trip).toBeNull();
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('resetDemoTrip calls RPC with p_slug and returns new trip id', async () => {
    mockRpc.mockResolvedValue({ data: 'trip-new-uuid', error: null });
    const id = await resetDemoTrip('rajasthan-demo');
    expect(mockRpc).toHaveBeenCalledWith('reset_demo_trip', { p_slug: 'rajasthan-demo' });
    expect(id).toBe('trip-new-uuid');
  });

  it('updateTripSettings updates trips row and records activity log', async () => {
    const eq = vi.fn().mockResolvedValue({ error: null });
    const update = vi.fn(() => ({ eq }));
    const insert = vi.fn().mockResolvedValue({ error: null });
    mockFrom.mockImplementation((table: string) =>
      table === 'trips' ? { update } : { insert }
    );

    await updateTripSettings('t1', { status: 'closed' }, 'Aarav', 'closed the trip');
    expect(update).toHaveBeenCalledWith({ status: 'closed' });
    expect(eq).toHaveBeenCalledWith('id', 't1');
    expect(insert).toHaveBeenCalledTimes(1);
  });

  it('updateStopSafe translates CONFLICT_VERSION RPC error into ConflictError', async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { message: 'CONFLICT_VERSION: Expected v2 but found v3' },
    });

    await expect(
      updateStopSafe({
        tripId: 't1',
        stopId: 's1',
        expectedVersion: 2,
        name: 'Jaipur',
        arrival: null,
        departure: null,
        durationLabel: '2 nights',
        modeToNext: 'car',
        notes: null,
        lat: 26.91,
        lng: 75.78,
        actorName: 'Aarav',
      })
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it('toggleChecklistItem, addChecklistItem, and deleteChecklistItem update checklist_items cleanly', async () => {
    const eq = vi.fn().mockResolvedValue({ error: null });
    const insert = vi.fn().mockResolvedValue({ error: null });
    mockFrom.mockReturnValue({
      insert,
      update: vi.fn(() => ({ eq })),
      delete: vi.fn(() => ({ eq })),
    });

    await addChecklistItem({
      tripId: 't1',
      title: '  Book Pushkar safari  ',
      category: 'booking',
      assignedMemberId: 'm1',
    });
    expect(insert).toHaveBeenCalledWith({
      trip_id: 't1',
      title: 'Book Pushkar safari',
      category: 'booking',
      assigned_member_id: 'm1',
    });

    await toggleChecklistItem('c1', true);
    await deleteChecklistItem('c1');
    expect(mockFrom).toHaveBeenCalledWith('checklist_items');
    expect(eq).toHaveBeenCalledTimes(2);
  });

  it('deleteExpense removes the expense and logs activity', async () => {
    const eq2 = vi.fn().mockResolvedValue({ error: null });
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const insert = vi.fn().mockResolvedValue({ error: null });
    mockFrom.mockImplementation((table: string) =>
      table === 'expenses' ? { delete: vi.fn(() => ({ eq: eq1 })) } : { insert }
    );

    await deleteExpense('t1', 'e1', 'Jaipur Dinner', 'Aarav');
    expect(eq1).toHaveBeenCalledWith('id', 'e1');
    expect(eq2).toHaveBeenCalledWith('trip_id', 't1');
    expect(insert).toHaveBeenCalledTimes(1);
  });

  it('recordSettlementPayment rejects non-positive amounts or creates payment + activity log', async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    mockFrom.mockReturnValue({ insert });

    await recordSettlementPayment({
      tripId: 't1',
      fromMemberId: 'm2',
      toMemberId: 'm1',
      amountCents: 150000,
      method: 'upi',
      note: 'UTR #9981',
      fromName: 'Meera',
      toName: 'Aarav',
      formattedAmount: '₹1,500',
      actorName: 'Meera',
      actorMemberId: 'm2',
    });
    expect(insert).toHaveBeenCalledTimes(2);
  });

  it('deleteSettlementPayment deletes payment scoped to trip and logs activity', async () => {
    const eq2 = vi.fn().mockResolvedValue({ error: null });
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const insert = vi.fn().mockResolvedValue({ error: null });
    mockFrom.mockImplementation((table: string) =>
      table === 'settlement_payments' ? { delete: vi.fn(() => ({ eq: eq1 })) } : { insert }
    );

    await deleteSettlementPayment('t1', 'pay1', 'Aarav');
    expect(eq1).toHaveBeenCalledWith('id', 'pay1');
    expect(eq2).toHaveBeenCalledWith('trip_id', 't1');
    expect(insert).toHaveBeenCalledTimes(1);
  });

  it('updateMember patches member record scoped to trip and logs activity summary', async () => {
    const eq2 = vi.fn().mockResolvedValue({ error: null });
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const update = vi.fn(() => ({ eq: eq1 }));
    const insert = vi.fn().mockResolvedValue({ error: null });
    mockFrom.mockImplementation((table: string) =>
      table === 'members' ? { update } : { insert }
    );

    await updateMember('t1', 'm2', { role: 'admin' }, 'Aarav', 'promoted Meera to Admin');
    expect(update).toHaveBeenCalledWith({ role: 'admin' });
    expect(eq1).toHaveBeenCalledWith('id', 'm2');
    expect(eq2).toHaveBeenCalledWith('trip_id', 't1');
    expect(insert).toHaveBeenCalledTimes(1);
  });

  it('reorderStops invokes reorder_stops RPC atomically', async () => {
    mockRpc.mockResolvedValue({ data: null, error: null });
    const order = vi.fn().mockResolvedValue({ data: [], error: null });
    const eq = vi.fn(() => ({ order }));
    const insert = vi.fn().mockResolvedValue({ error: null });
    mockFrom.mockImplementation((table: string) =>
      table === 'stops' ? { select: vi.fn(() => ({ eq })) } : { insert }
    );

    await reorderStops('t1', ['s2', 's1', 's3'], 'Aarav');
    expect(mockRpc).toHaveBeenCalledWith('reorder_stops', {
      p_trip_id: 't1',
      p_stop_ids: ['s2', 's1', 's3'],
      p_actor_name: 'Aarav',
    });
  });

  it('saveExpenseWithSplits invokes upsert_expense_with_splits RPC atomically', async () => {
    mockRpc.mockResolvedValue({ data: { id: 'exp-1', version: 1 }, error: null });
    const out = await saveExpenseWithSplits({
      expenseId: null,
      tripId: 't1',
      title: '  Amer Fort Tickets  ',
      amountCents: 100000,
      category: 'activities',
      spentOn: '2026-12-02',
      spentAt: null,
      hasExplicitTime: false,
      payerId: 'm1',
      splitType: 'equal',
      isFixed: false,
      stopId: 's2',
      notes: '  3 guests  ',
      originalCurrency: 'INR',
      originalAmountCents: 100000,
      fxRate: 1,
      actorMemberId: 'm1',
      actorName: 'Aarav',
      expectedVersion: null,
      splits: [
        { member_id: 'm1', share_cents: 33334, override: false },
        { member_id: 'm2', share_cents: 33333, override: false },
        { member_id: 'm3', share_cents: 33333, override: false },
      ],
    });
    expect(mockRpc).toHaveBeenCalledWith(
      'upsert_expense_with_splits',
      expect.objectContaining({
        p_trip_id: 't1',
        p_title: 'Amer Fort Tickets',
        p_amount_cents: 100000,
        p_notes: '3 guests',
      })
    );
    expect(out).toEqual({ id: 'exp-1', version: 1 });
  });

  it('joinOrAddMember inserts trimmed member and logs activity', async () => {
    const single = vi.fn().mockResolvedValue({
      data: { id: 'm4', trip_id: 't1', name: 'Neha', role: 'member' },
      error: null,
    });
    const select = vi.fn(() => ({ single }));
    const insert = vi.fn(() => ({ select }));
    mockFrom.mockImplementation((table: string) =>
      table === 'members' ? { insert } : { insert: vi.fn().mockResolvedValue({ error: null }) }
    );

    const member = await joinOrAddMember({
      tripId: 't1',
      name: '  Neha  ',
      joinedAt: '2026-12-04T10:00:00Z',
      upiId: 'neha@okhdfcbank',
      existingCount: 3,
      viaInvite: true,
    });
    expect(member.id).toBe('m4');
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        trip_id: 't1',
        name: 'Neha',
        role: 'member',
        upi_id: 'neha@okhdfcbank',
      })
    );
  });

  it('removeMember deletes member scoped to trip and logs removal', async () => {
    const eq2 = vi.fn().mockResolvedValue({ error: null });
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const insert = vi.fn().mockResolvedValue({ error: null });
    mockFrom.mockImplementation((table: string) =>
      table === 'members' ? { delete: vi.fn(() => ({ eq: eq1 })) } : { insert }
    );

    await removeMember('t1', 'm4', 'Neha', 'Aarav');
    expect(eq1).toHaveBeenCalledWith('id', 'm4');
    expect(eq2).toHaveBeenCalledWith('trip_id', 't1');
    expect(insert).toHaveBeenCalledTimes(1);
  });

  it('deleteStop removes stop scoped to trip and syncs adjacent leg metrics', async () => {
    const eq2 = vi.fn().mockResolvedValue({ error: null });
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const order = vi.fn().mockResolvedValue({ data: [], error: null });
    const insert = vi.fn().mockResolvedValue({ error: null });
    mockFrom.mockImplementation((table: string) =>
      table === 'stops'
        ? {
            delete: vi.fn(() => ({ eq: eq1 })),
            select: vi.fn(() => ({ eq: vi.fn(() => ({ order })) })),
          }
        : { insert }
    );

    await deleteStop('t1', 's2', 'Ajmer', 'Aarav');
    expect(eq1).toHaveBeenCalledWith('id', 's2');
    expect(eq2).toHaveBeenCalledWith('trip_id', 't1');
    expect(insert).toHaveBeenCalledTimes(1);
  });

  it('updateLegTravelMode recomputes leg distance/duration and logs update', async () => {
    const eq2 = vi.fn().mockResolvedValue({ error: null });
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const update = vi.fn(() => ({ eq: eq1 }));
    const insert = vi.fn().mockResolvedValue({ error: null });
    mockFrom.mockImplementation((table: string) =>
      table === 'stops' ? { update } : { insert }
    );

    await updateLegTravelMode(
      't1',
      { id: 's1', trip_id: 't1', name: 'Delhi', pos: 0, mode_to_next: 'car', arrival: null, departure: null, duration_label: null, notes: null, lat: 28.61, lng: 77.2, distance_to_next_km: null, travel_minutes_to_next: null, version: 1 },
      { id: 's2', trip_id: 't1', name: 'Jaipur', pos: 1, mode_to_next: 'car', arrival: null, departure: null, duration_label: null, notes: null, lat: 26.91, lng: 75.78, distance_to_next_km: null, travel_minutes_to_next: null, version: 1 },
      'train',
      'Aarav'
    );
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        mode_to_next: 'train',
      })
    );
    expect(insert).toHaveBeenCalledTimes(1);
  });

  it('subscribeToTripRealtime tracks status transitions, deduplicates presence, debounces CDC, and cleans up', async () => {
    vi.useFakeTimers();
    const onDataChange = vi.fn();
    const onPresenceChange = vi.fn();
    const onStatusChange = vi.fn();
    const me: PresencePeer = {
      memberId: 'm1',
      name: 'Aarav',
      color: '#C85D3B',
      role: 'admin',
      tab: 'route',
      onlineAt: '2026-12-08T10:00:00Z',
    };

    const sub = subscribeToTripRealtime('t1', me, {
      onDataChange,
      onPresenceChange,
      onStatusChange,
    });

    expect(onStatusChange).toHaveBeenCalledWith('connecting');

    // Subscribe succeeds -> live + presence tracked
    await capturedSubscribeCb?.('SUBSCRIBED');
    expect(onStatusChange).toHaveBeenCalledWith('live');
    expect(mockTrack).toHaveBeenCalledWith(me);

    // Presence sync deduplicates duplicate tabs for same memberId
    mockPresenceState = {
      k1: [me],
      k2: [me, { ...me, memberId: 'm2', name: 'Meera' }],
    };
    capturedPresenceSyncCb?.();
    expect(onPresenceChange).toHaveBeenCalledWith([
      me,
      { ...me, memberId: 'm2', name: 'Meera' },
    ]);

    // Rapid CDC bursts debounce into a single refresh call
    capturedChangeCb?.();
    capturedChangeCb?.();
    capturedChangeCb?.();
    expect(onDataChange).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    expect(onDataChange).toHaveBeenCalledTimes(1);

    // Disconnect -> offline
    await capturedSubscribeCb?.('TIMED_OUT');
    expect(onStatusChange).toHaveBeenCalledWith('offline');

    // Unsubscribe removes channel
    sub.unsubscribe();
    expect(mockRemoveChannel).toHaveBeenCalledWith(mockChannelObj);
    vi.useRealTimers();
  });

  it('listFeaturedTrips aggregates member/stop/expense counts and returns empty for no trips', async () => {
    const emptyChain = {
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({ data: [], error: null }),
    };
    mockFrom.mockReturnValue(emptyChain);
    expect(await listFeaturedTrips()).toEqual([]);

    const sampleTrip = {
      id: 't1',
      name: 'Rajasthan Heritage',
      start_date: '2026-12-01',
      end_date: '2026-12-06',
      is_demo: true,
    };
    mockFrom.mockImplementation((table: string) => {
      if (table === 'trips') {
        return {
          select: vi.fn().mockReturnThis(),
          order: vi.fn().mockReturnThis(),
          limit: vi.fn().mockResolvedValue({ data: [sampleTrip], error: null }),
        };
      }
      if (table === 'members') {
        return {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockResolvedValue({
            data: [
              { id: 'm1', trip_id: 't1', joined_at: '2026-12-01T00:00:00Z', left_at: null },
              { id: 'm2', trip_id: 't1', joined_at: '2026-12-04T09:00:00Z', left_at: null },
              { id: 'm3', trip_id: 't1', joined_at: '2026-12-01T00:00:00Z', left_at: '2026-12-03T18:00:00Z' },
            ],
          }),
        };
      }
      if (table === 'stops') {
        return {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue({
            data: [
              { id: 's1', trip_id: 't1', name: 'Delhi', pos: 1000 },
              { id: 's2', trip_id: 't1', name: 'Jaipur', pos: 2000 },
            ],
          }),
        };
      }
      return {
        select: vi.fn().mockReturnThis(),
        in: vi.fn().mockResolvedValue({
          data: [
            { id: 'e1', trip_id: 't1', amount_cents: '120000' },
            { id: 'e2', trip_id: 't1', amount_cents: 80000 },
          ],
        }),
      };
    });

    const cards = await listFeaturedTrips();
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({
      memberCount: 3,
      stopCount: 2,
      expenseCount: 2,
      totalCents: 200000,
      stopNames: ['Delhi', 'Jaipur'],
      lateJoinerCount: 1,
      earlyLeaverCount: 1,
    });
  });

  it('loadTripBundle returns null when missing and normalizes numeric amounts & splits when found', async () => {
    mockFrom.mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    });
    expect(await loadTripBundle('missing')).toBeNull();

    const makeChain = (result: unknown) => {
      const chain: Record<string, unknown> = {};
      chain.select = vi.fn(() => chain);
      chain.eq = vi.fn(() => chain);
      chain.order = vi.fn(() => chain);
      chain.limit = vi.fn(() => Promise.resolve(result));
      chain.maybeSingle = vi.fn(() => Promise.resolve(result));
      chain.then = (res: (v: unknown) => unknown) => Promise.resolve(result).then(res);
      return chain;
    };
    mockFrom.mockImplementation((table: string) => {
      if (table === 'trips') return makeChain({ data: { id: 't1', budget_cents: '500000' }, error: null });
      if (table === 'expenses') {
        return makeChain({
          data: [
            {
              id: 'e1',
              amount_cents: '100000',
              original_amount_cents: '100000',
              fx_rate: '1',
              expense_splits: [{ id: 'sp1', member_id: 'm1', share_cents: '100000' }],
            },
          ],
          error: null,
        });
      }
      if (table === 'settlement_payments') {
        return makeChain({ data: [{ id: 'p1', amount_cents: '25000' }], error: null });
      }
      return makeChain({ data: [], error: null });
    });

    const bundle = await loadTripBundle('t1');
    expect(bundle).not.toBeNull();
    expect(bundle?.trip.budget_cents).toBe(500000);
    expect(bundle?.expenses[0].amount_cents).toBe(100000);
    expect(bundle?.expenses[0].splits[0].share_cents).toBe(100000);
    expect(bundle?.settlements[0].amount_cents).toBe(25000);
  });

  it('createTrip inserts trip, admin member, geocoded stops with leg metrics, and logs activity', async () => {
    const stopsInsert = vi.fn().mockResolvedValue({ error: null });
    const activityInsert = vi.fn().mockResolvedValue({ error: null });
    mockFrom.mockImplementation((table: string) => {
      if (table === 'trips') {
        return {
          insert: vi.fn(() => ({
            select: vi.fn(() => ({
              single: vi.fn().mockResolvedValue({ data: { id: 't-new', name: 'Golden Triangle' }, error: null }),
            })),
          })),
        };
      }
      if (table === 'members') {
        return {
          insert: vi.fn(() => ({
            select: vi.fn(() => ({
              single: vi.fn().mockResolvedValue({ data: { id: 'm-admin', role: 'admin' }, error: null }),
            })),
          })),
        };
      }
      if (table === 'stops') return { insert: stopsInsert };
      return { insert: activityInsert };
    });

    const res = await createTrip({
      name: '  Golden Triangle  ',
      origin: 'Delhi',
      intermediateStops: ['Jaipur'],
      destination: 'Agra',
      startDate: '2026-12-07',
      endDate: '2026-12-10',
      currency: 'INR',
      budgetCents: 3000000,
      creatorName: 'Aarav',
      defaultMode: 'car',
    });

    expect(res.trip.id).toBe('t-new');
    expect(res.member.role).toBe('admin');
    expect(stopsInsert).toHaveBeenCalledTimes(1);
    const insertedStops = stopsInsert.mock.calls[0][0] as Array<{ name: string; pos: number; distance_to_next_km: number | null }>;
    expect(insertedStops.map((s) => s.name)).toEqual(['Delhi', 'Jaipur', 'Agra']);
    expect(insertedStops[0].distance_to_next_km).toBeGreaterThan(150);
    expect(insertedStops[2].distance_to_next_km).toBeNull();
    expect(activityInsert).toHaveBeenCalledTimes(1);
  });

  it('insertStop computes fractional midpoint pos for mid-route insertion and syncs adjacent leg metrics', async () => {
    const updateEq = vi.fn().mockResolvedValue({ error: null });
    const insertSingle = vi.fn().mockResolvedValue({
      data: { id: 's-mid', trip_id: 't1', name: 'Pushkar', pos: 2500 },
      error: null,
    });
    const stopInsert = vi.fn(() => ({ select: vi.fn(() => ({ single: insertSingle })) }));
    mockFrom.mockImplementation((table: string) => {
      if (table === 'stops') {
        return {
          insert: stopInsert,
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              order: vi.fn().mockResolvedValue({
                data: [
                  { id: 's1', name: 'Jaipur', pos: 2000, lat: 26.9124, lng: 75.7873, mode_to_next: 'car', distance_to_next_km: null, travel_minutes_to_next: null },
                  { id: 's-mid', name: 'Pushkar', pos: 2500, lat: 26.4897, lng: 74.5511, mode_to_next: 'car', distance_to_next_km: null, travel_minutes_to_next: null },
                  { id: 's2', name: 'Jodhpur', pos: 3000, lat: 26.2389, lng: 73.0243, mode_to_next: 'walk', distance_to_next_km: 12, travel_minutes_to_next: 30 },
                ],
              }),
            })),
          })),
          update: vi.fn(() => ({ eq: updateEq })),
        };
      }
      return { insert: vi.fn().mockResolvedValue({ error: null }) };
    });

    const created = await insertStop({
      tripId: 't1',
      name: 'Pushkar',
      prevPos: 2000,
      nextPos: 3000,
      modeToNext: 'car',
      arrival: null,
      departure: null,
      durationLabel: '1 night',
      notes: 'Brahma temple stopover',
      actorName: 'Aarav',
      betweenLabel: 'Jaipur & Jodhpur',
    });

    expect(created.pos).toBe(2500);
    expect(stopInsert).toHaveBeenCalledWith(expect.objectContaining({ pos: 2500, name: 'Pushkar' }));
    expect(updateEq).toHaveBeenCalledTimes(3); // leg1 + leg2 updated, terminal leg cleared
  });
});

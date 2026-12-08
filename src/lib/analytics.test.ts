import { describe, expect, it } from 'vitest';
import type { Expense, Member, SettlementPayment, Stop, Trip } from '../types';
import { computeTripAnalytics } from './analytics';
import {
  formatDateTime,
  formatMoney,
  formatShortDate,
  getTripDayNumber,
  isoToLocalDate,
  minorToInputString,
} from './format';
import { computeNaiveDirectDebts, countRawExpenseObligations } from './settlement';

const sampleTrip: Trip = {
  id: 'trip-raj',
  name: 'Rajasthan Loop',
  join_code: 'RAJ2026',
  origin: 'Delhi',
  destination: 'Udaipur',
  start_date: '2026-12-01',
  end_date: '2026-12-05',
  currency: 'INR',
  status: 'active',
  budget_cents: 2000000, // ₹20,000
  description: null,
  is_demo: false,
  demo_slug: null,
  closed_at: null,
  admin_pin: null,
  version: 1,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
};

const sampleMembers: Member[] = [
  {
    id: 'm1',
    trip_id: 'trip-raj',
    name: 'Aarav',
    role: 'admin',
    avatar_color: '#C85D3B',
    upi_id: 'aarav@okaxis',
    email: null,
    joined_at: '2026-12-01T06:00:00Z',
    left_at: null,
    note: null,
  },
  {
    id: 'm2',
    trip_id: 'trip-raj',
    name: 'Meera',
    role: 'member',
    avatar_color: '#0D7377',
    upi_id: null,
    email: null,
    joined_at: '2026-12-01T06:00:00Z',
    left_at: '2026-12-03T12:00:00Z', // Early leaver
    note: null,
  },
  {
    id: 'm3',
    trip_id: 'trip-raj',
    name: 'Rohan',
    role: 'member',
    avatar_color: '#3B6EA5',
    upi_id: null,
    email: null,
    joined_at: '2026-12-03T09:00:00Z', // Late joiner
    left_at: null,
    note: null,
  },
];

const sampleStops: Stop[] = [
  {
    id: 's1',
    trip_id: 'trip-raj',
    pos: 0,
    name: 'Delhi',
    lat: 28.61,
    lng: 77.2,
    arrival: null,
    departure: null,
    duration_label: 'Start',
    mode_to_next: 'car',
    distance_to_next_km: 280,
    travel_minutes_to_next: 300,
    notes: null,
    version: 1,
  },
  {
    id: 's2',
    trip_id: 'trip-raj',
    pos: 1,
    name: 'Jaipur',
    lat: 26.91,
    lng: 75.78,
    arrival: null,
    departure: null,
    duration_label: '2 nights',
    mode_to_next: 'car',
    distance_to_next_km: null,
    travel_minutes_to_next: null,
    notes: null,
    version: 1,
  },
];

const sampleExpenses: Expense[] = [
  {
    id: 'e1',
    trip_id: 'trip-raj',
    title: 'Tempo Traveller Booking',
    amount_cents: 600000, // ₹6,000 fixed upfront
    original_currency: 'INR',
    original_amount_cents: 600000,
    fx_rate: 1,
    category: 'transport',
    spent_on: '2026-12-01',
    spent_at: null,
    has_explicit_time: false,
    stop_id: 's1',
    payer_id: 'm1',
    split_type: 'equal',
    is_fixed: true,
    notes: null,
    created_by_member_id: 'm1',
    version: 1,
    created_at: '2026-12-01T07:00:00Z',
    updated_at: '2026-12-01T07:00:00Z',
    splits: [
      { id: 'sp1', expense_id: 'e1', member_id: 'm1', share_cents: 200000, override: false },
      { id: 'sp2', expense_id: 'e1', member_id: 'm2', share_cents: 200000, override: false },
      { id: 'sp3', expense_id: 'e1', member_id: 'm3', share_cents: 200000, override: true },
    ],
  },
  {
    id: 'e2',
    trip_id: 'trip-raj',
    title: 'Jaipur Dinner',
    amount_cents: 200000, // ₹2,000 on-trip
    original_currency: 'INR',
    original_amount_cents: 200000,
    fx_rate: 1,
    category: 'food',
    spent_on: '2026-12-02',
    spent_at: '2026-12-02T20:00:00Z',
    has_explicit_time: true,
    stop_id: 's2',
    payer_id: 'm2',
    split_type: 'equal',
    is_fixed: false,
    notes: null,
    created_by_member_id: 'm2',
    version: 1,
    created_at: '2026-12-02T20:00:00Z',
    updated_at: '2026-12-02T20:00:00Z',
    splits: [
      { id: 'sp4', expense_id: 'e2', member_id: 'm1', share_cents: 100000, override: false },
      { id: 'sp5', expense_id: 'e2', member_id: 'm2', share_cents: 100000, override: false },
    ],
  },
  {
    id: 'e3',
    trip_id: 'trip-raj',
    title: 'Highway Tolls',
    amount_cents: 200000, // ₹2,000 unassigned stop
    original_currency: 'INR',
    original_amount_cents: 200000,
    fx_rate: 1,
    category: 'transport',
    spent_on: '2026-12-04',
    spent_at: null,
    has_explicit_time: false,
    stop_id: null,
    payer_id: 'm3',
    split_type: 'equal',
    is_fixed: false,
    notes: null,
    created_by_member_id: 'm3',
    version: 1,
    created_at: '2026-12-04T11:00:00Z',
    updated_at: '2026-12-04T11:00:00Z',
    splits: [
      { id: 'sp6', expense_id: 'e3', member_id: 'm1', share_cents: 100000, override: false },
      { id: 'sp7', expense_id: 'e3', member_id: 'm3', share_cents: 100000, override: false },
    ],
  },
];

describe('computeTripAnalytics & settlement baselines', () => {
  it('aggregates spend, budget, fixed vs on-trip, stops, late-joiners, early-leavers, overrides, and zero-sum', () => {
    const partialSettlement: SettlementPayment[] = [
      {
        id: 'pay1',
        trip_id: 'trip-raj',
        from_member_id: 'm2',
        to_member_id: 'm1',
        amount_cents: 100000,
        method: 'upi',
        note: 'UTR 1234',
        settled_at: '2026-12-04T15:00:00Z',
        created_by_member_id: 'm1',
      },
    ];

    const analytics = computeTripAnalytics(
      sampleTrip,
      sampleMembers,
      sampleStops,
      sampleExpenses,
      partialSettlement
    );

    expect(analytics.totalCents).toBe(1000000);
    expect(analytics.fixedCents).toBe(600000);
    expect(analytics.onTripCents).toBe(400000);
    expect(analytics.budgetUsedPercent).toBe(50);
    expect(analytics.zeroSumInvariantOk).toBe(true);
    expect(analytics.overrideCount).toBe(1);
    expect(analytics.lateJoiners.map((m) => m.id)).toEqual(['m3']);
    expect(analytics.earlyLeavers.map((m) => m.id)).toEqual(['m2']);
    expect(analytics.totalDistanceKm).toBe(280);
    expect(analytics.totalTravelMinutes).toBe(300);
    expect(analytics.settledTotalCents).toBe(100000);

    // Stop stats preserve route order + unassigned bucket
    expect(analytics.stopStats.map((s) => s.stopId)).toEqual(['s1', 's2', 'unassigned']);

    // Circular obligations: raw count = 4 non-self split entries
    expect(countRawExpenseObligations(sampleExpenses)).toBe(4);
    const naive = computeNaiveDirectDebts(sampleExpenses);
    expect(naive.length).toBeGreaterThanOrEqual(2);

    // Full plan: m2 owes ₹1,000, m3 owes ₹1,000 -> both pay m1 ₹1,000
    expect(analytics.fullSettlementPlan).toHaveLength(2);
    // Remaining plan after m2 paid ₹1,000: only m3 -> m1 ₹1,000 left!
    expect(analytics.remainingSettlementPlan).toEqual([
      { fromId: 'm3', toId: 'm1', amountCents: 100000 },
    ]);
  });

  it('handles an empty trip gracefully without division by zero', () => {
    const empty = computeTripAnalytics({ ...sampleTrip, budget_cents: null }, [], [], [], []);
    expect(empty.totalCents).toBe(0);
    expect(empty.avgPerMemberCents).toBe(0);
    expect(empty.budgetUsedPercent).toBeNull();
    expect(empty.zeroSumInvariantOk).toBe(true);
    expect(empty.fullSettlementPlan).toEqual([]);
  });
});

describe('format helpers', () => {
  it('formats INR signed, compact, and explicit decimals cleanly', () => {
    expect(formatMoney(150000, 'INR', { signed: true })).toMatch(/^\+₹1,500/);
    expect(formatMoney(-150050, 'INR', { signed: true, alwaysShowDecimals: true })).toBe(
      '−₹1,500.50'
    );
    expect(formatMoney(2500000, 'INR', { compact: true })).toContain('₹');
    expect(formatMoney(1200, 'JPY')).toBe('¥1,200');
  });

  it('converts minor units back into input strings', () => {
    expect(minorToInputString(0, 'INR')).toBe('0');
    expect(minorToInputString(125000, 'INR')).toBe('1250');
    expect(minorToInputString(125050, 'INR')).toBe('1250.50');
    expect(minorToInputString(450, 'JPY')).toBe('450');
  });

  it('formats dates and calculates trip day numbers reliably', () => {
    expect(isoToLocalDate('2026-12-03T10:30:00Z')).toMatch(/^2026-12-03$/);
    expect(getTripDayNumber('2026-12-01', '2026-12-01')).toBe(1);
    expect(getTripDayNumber('2026-12-04', '2026-12-01')).toBe(4);
    expect(getTripDayNumber('2026-12-01', null)).toBeNull();
    expect(formatShortDate('2026-12-08')).toContain('Dec');
    expect(formatShortDate(null)).toBe('—');
    expect(formatDateTime('2026-12-08T09:30:00Z')).toContain('Dec');
    expect(formatDateTime(null)).toBe('—');
  });
});

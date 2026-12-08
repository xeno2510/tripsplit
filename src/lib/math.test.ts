import { describe, expect, it } from 'vitest';
import {
  calculateEqualSplit,
  calculateProportionalSplit,
  checkMemberEligibility,
  computeMemberBalances,
  computeNaiveDirectDebts,
  formatMoney,
  parseMoneyToMinor,
  simplifyDebtsOptimal,
} from './math';
import type { Expense, Member } from '../types';

const makeMember = (overrides: Partial<Member> & { id: string; name: string }): Member => ({
  trip_id: 't1',
  role: 'member',
  joined_at: '2026-12-07T00:00:00Z',
  left_at: null,
  avatar_color: '#C85A32',
  upi_id: null,
  email: null,
  note: null,
  ...overrides,
});

const makeExpense = (
  id: string,
  payerId: string,
  amountCents: number,
  spentOn: string,
  splits: Array<{ member_id: string; share_cents: number; override?: boolean }>
): Expense => ({
  id,
  trip_id: 't1',
  title: `Exp ${id}`,
  amount_cents: amountCents,
  category: 'food',
  spent_on: spentOn,
  spent_at: null,
  has_explicit_time: false,
  payer_id: payerId,
  split_type: 'equal',
  is_fixed: false,
  stop_id: null,
  notes: null,
  original_currency: null,
  original_amount_cents: null,
  fx_rate: 1,
  created_by_member_id: payerId,
  version: 1,
  created_at: '2026-12-07T10:00:00Z',
  updated_at: '2026-12-07T10:00:00Z',
  splits: splits.map((s, idx) => ({
    id: `${id}-${idx}`,
    expense_id: id,
    member_id: s.member_id,
    share_cents: s.share_cents,
    override: Boolean(s.override),
  })),
});

describe('TripSplit Deterministic Math & Rounding Engine', () => {
  it('parses decimal strings safely without IEEE-754 float bugs', () => {
    expect(parseMoneyToMinor('19.99', 'USD')).toBe(1999);
    expect(parseMoneyToMinor('333.34', 'INR')).toBe(33334);
    expect(parseMoneyToMinor('1,25,000.50', 'INR')).toBe(12500050);
    expect(parseMoneyToMinor('1500', 'JPY')).toBe(1500);
    expect(formatMoney(3202000, 'INR')).toBe('₹32,020');
    expect(formatMoney(33334, 'INR')).toBe('₹333.34');
  });

  it('Edge Case #5: distributes uneven equal splits with ZERO penny loss', () => {
    const res = calculateEqualSplit(100000, ['m3', 'm1', 'm2']); // ₹1,000 / 3
    expect(res.shares).toEqual({ m1: 33334, m2: 33333, m3: 33333 });
    expect(Object.values(res.shares).reduce((a, b) => a + b, 0)).toBe(100000);
    expect(res.remainderCount).toBe(1);

    const seven = calculateEqualSplit(10000, ['a', 'b', 'c', 'd', 'e', 'f', 'g']);
    expect(Object.values(seven.shares).reduce((a, b) => a + b, 0)).toBe(10000);
    expect(Math.max(...Object.values(seven.shares)) - Math.min(...Object.values(seven.shares))).toBe(1);
  });

  it('uses Hamilton Largest Remainder Method for percentages and weighted shares', () => {
    const pct = calculateProportionalSplit(10000, [
      { memberId: 'a', weight: 33.33 },
      { memberId: 'b', weight: 33.33 },
      { memberId: 'c', weight: 33.34 },
    ]);
    expect(Object.values(pct.shares).reduce((a, b) => a + b, 0)).toBe(10000);

    const w = calculateProportionalSplit(50000, [
      { memberId: 'couple', weight: 2 },
      { memberId: 'solo1', weight: 1 },
      { memberId: 'solo2', weight: 1 },
      { memberId: 'half', weight: 0.5 },
    ]);
    expect(Object.values(w.shares).reduce((a, b) => a + b, 0)).toBe(50000);
  });

  it('Edge Case #1 & #2: Late-joiner and early-leaver eligibility rules', () => {
    const neha = makeMember({
      id: 'neha',
      name: 'Neha',
      joined_at: '2026-12-10T08:30:00Z', // Day 4
    });
    expect(checkMemberEligibility(neha, '2026-12-07', null, false, '2026-12-07').eligible).toBe(false);
    expect(checkMemberEligibility(neha, '2026-12-09', null, false, '2026-12-07').eligible).toBe(false);
    expect(checkMemberEligibility(neha, '2026-12-10', null, false, '2026-12-07').eligible).toBe(true);
    expect(checkMemberEligibility(neha, '2026-12-10', '2026-12-10T07:00:00Z', true, '2026-12-07').eligible).toBe(false);
    expect(checkMemberEligibility(neha, '2026-12-10', '2026-12-10T09:00:00Z', true, '2026-12-07').eligible).toBe(true);

    const kabir = makeMember({
      id: 'kabir',
      name: 'Kabir',
      joined_at: '2026-11-20T00:00:00Z',
      left_at: '2026-11-21T12:30:00Z', // Day 2 evening
    });
    expect(checkMemberEligibility(kabir, '2026-11-21', null, false, '2026-11-20').eligible).toBe(true);
    expect(checkMemberEligibility(kabir, '2026-11-21', '2026-11-21T15:00:00Z', true, '2026-11-20').eligible).toBe(false);
    expect(checkMemberEligibility(kabir, '2026-11-22', null, false, '2026-11-20').eligible).toBe(false);
  });

  it('Edge Case #3 & #4: Partial split & self-paid share cancellation', () => {
    const members = [
      makeMember({ id: 'aman', name: 'Aman' }),
      makeMember({ id: 'riya', name: 'Riya' }),
      makeMember({ id: 'karan', name: 'Karan' }),
    ];
    // Riya pays ₹1,850 for Riya (₹1,100) and Karan (₹750). Aman unaffected!
    const exp = makeExpense('e1', 'riya', 185000, '2026-12-08', [
      { member_id: 'riya', share_cents: 110000 },
      { member_id: 'karan', share_cents: 75000 },
    ]);
    const balances = computeMemberBalances(members, [exp]);
    const byId = Object.fromEntries(balances.map((b) => [b.memberId, b.expenseNetCents]));
    expect(byId.aman).toBe(0);
    expect(byId.riya).toBe(75000); // Self share ₹1,100 NOT owed to herself!
    expect(byId.karan).toBe(-75000);
  });

  it('Edge Case #6: Collapses pure circular debt A->B->C->A to ZERO transactions', () => {
    const members = [
      makeMember({ id: 'A', name: 'A' }),
      makeMember({ id: 'B', name: 'B' }),
      makeMember({ id: 'C', name: 'C' }),
    ];
    const expenses = [
      makeExpense('1', 'B', 10000, '2026-12-07', [{ member_id: 'A', share_cents: 10000 }]),
      makeExpense('2', 'C', 10000, '2026-12-07', [{ member_id: 'B', share_cents: 10000 }]),
      makeExpense('3', 'A', 10000, '2026-12-07', [{ member_id: 'C', share_cents: 10000 }]),
    ];
    expect(computeNaiveDirectDebts(expenses)).toHaveLength(3);
    const balances = computeMemberBalances(members, expenses);
    const plan = simplifyDebtsOptimal(balances.map((b) => ({ memberId: b.memberId, netCents: b.expenseNetCents })));
    expect(plan).toHaveLength(0);
  });

  it('beats naive greedy with Exact Subset-Sum DP on disjoint zero-sum subgroups', () => {
    // Classic counterexample where naive greedy produces 5 transfers instead of optimal 4:
    // Subgroup 1: -6, -4, +10 (2 tx) | Subgroup 2: -7, +3, +4 (2 tx) => Optimal is 4 tx!
    const plan = simplifyDebtsOptimal([
      { memberId: 'm1', netCents: -700 },
      { memberId: 'm2', netCents: -600 },
      { memberId: 'm3', netCents: -400 },
      { memberId: 'm4', netCents: 1000 },
      { memberId: 'm5', netCents: 400 },
      { memberId: 'm6', netCents: 300 },
    ]);
    // Note: -400 and +400 also cancel directly (1 tx), leaving [-700, -600, +1000, +300] (3 tx) => 4 tx total!
    expect(plan.length).toBe(4);

    // Harder counterexample with NO equal pairs:
    // Group 1: [-11, -3, +14] (2 tx), Group 2: [-10, +8, +2] (2 tx) => 4 tx!
    // Naive greedy pairs -11 with +14 (rem +3), -10 with +8 (rem -2), -3 with +3 (0), -2 with +2 (0) -> also 4.
    // True greedy-breaker: [-15, -5, +12, +8] & [-14, -4, +11, +7] -> optimal 6 tx (8 - 2 = 6), greedy produces 7!
    const hard = [
      { memberId: 'a', netCents: -15 },
      { memberId: 'b', netCents: -5 },
      { memberId: 'c', netCents: 12 },
      { memberId: 'd', netCents: 8 },
      { memberId: 'e', netCents: -14 },
      { memberId: 'f', netCents: -4 },
      { memberId: 'g', netCents: 11 },
      { memberId: 'h', netCents: 7 },
    ];
    const opt = simplifyDebtsOptimal(hard);
    expect(opt.length).toBe(6);

    // Verify all balances settle to exactly zero
    const settled = new Map(hard.map((x) => [x.memberId, x.netCents]));
    for (const tx of opt) {
      expect(tx.amountCents).toBeGreaterThan(0);
      settled.set(tx.fromId, (settled.get(tx.fromId) ?? 0) + tx.amountCents);
      settled.set(tx.toId, (settled.get(tx.toId) ?? 0) - tx.amountCents);
    }
    for (const val of settled.values()) {
      expect(val).toBe(0);
    }
  });

  it('fuzz test: 150 random multi-user groups settle cleanly to zero with zero-sum invariant', () => {
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    for (let t = 0; t < 150; t++) {
      const n = 2 + Math.floor(rand() * 10);
      const balances: { memberId: string; netCents: number }[] = [];
      let sum = 0;
      for (let i = 0; i < n - 1; i++) {
        const v = Math.floor((rand() - 0.5) * 20000);
        balances.push({ memberId: `u${i}`, netCents: v });
        sum += v;
      }
      balances.push({ memberId: `u${n - 1}`, netCents: -sum });

      const plan = simplifyDebtsOptimal(balances);
      const nonZeroCount = balances.filter((b) => b.netCents !== 0).length;
      expect(plan.length).toBeLessThanOrEqual(Math.max(0, nonZeroCount - 1));

      const after = new Map(balances.map((b) => [b.memberId, b.netCents]));
      for (const tx of plan) {
        expect(tx.fromId).not.toBe(tx.toId);
        expect(tx.amountCents).toBeGreaterThan(0);
        after.set(tx.fromId, (after.get(tx.fromId) ?? 0) + tx.amountCents);
        after.set(tx.toId, (after.get(tx.toId) ?? 0) - tx.amountCents);
      }
      for (const v of after.values()) {
        expect(v).toBe(0);
      }
    }
  });

  it('matches PDF Section 9 illustrative Rajasthan Trip scenario accurately', () => {
    const aman = makeMember({ id: 'aman', name: 'Aman', role: 'admin', joined_at: '2026-12-07T00:00:00Z' });
    const riya = makeMember({ id: 'riya', name: 'Riya', joined_at: '2026-12-07T00:00:00Z' });
    const karan = makeMember({ id: 'karan', name: 'Karan', joined_at: '2026-12-07T00:00:00Z' });
    const neha = makeMember({ id: 'neha', name: 'Neha', joined_at: '2026-12-10T08:00:00Z' });

    const exps = [
      // Hotel ₹9,000 Day 1 fixed (Aman, Riya, Karan)
      makeExpense('hotel', 'aman', 900000, '2026-12-07', [
        { member_id: 'aman', share_cents: 300000 },
        { member_id: 'riya', share_cents: 300000 },
        { member_id: 'karan', share_cents: 300000 },
      ]),
      // Dinner ₹2,400 Day 2 (Riya paid; Aman, Riya, Karan)
      makeExpense('dinner', 'riya', 240000, '2026-12-08', [
        { member_id: 'aman', share_cents: 80000 },
        { member_id: 'riya', share_cents: 80000 },
        { member_id: 'karan', share_cents: 80000 },
      ]),
      // Scooter ₹1,200 Day 4 (Karan paid; all 4 including Neha)
      makeExpense('scooter', 'karan', 120000, '2026-12-10', [
        { member_id: 'aman', share_cents: 30000 },
        { member_id: 'riya', share_cents: 30000 },
        { member_id: 'karan', share_cents: 30000 },
        { member_id: 'neha', share_cents: 30000 },
      ]),
    ];

    const balances = computeMemberBalances([aman, riya, karan, neha], exps);
    const map = Object.fromEntries(balances.map((b) => [b.memberId, b]));
    expect(map.neha.consumedCents).toBe(30000); // ONLY ₹300 scooter share!
    expect(map.aman.expenseNetCents).toBe(490000); // 9000 - 4100 = +4900
    expect(map.riya.expenseNetCents).toBe(-170000); // 2400 - 4100 = -1700
    expect(map.karan.expenseNetCents).toBe(-290000); // 1200 - 4100 = -2900
    expect(map.neha.expenseNetCents).toBe(-30000); // 0 - 300 = -300

    const plan = simplifyDebtsOptimal(balances.map((b) => ({ memberId: b.memberId, netCents: b.expenseNetCents })));
    expect(plan).toHaveLength(3);
    expect(plan.reduce((a, t) => a + t.amountCents, 0)).toBe(490000);
  });
});

import { CATEGORY_MAP } from './constants';
import type {
  Expense, ExpenseCategory, Member, MemberBalance,
  SettlementPayment, Stop, Transfer, Trip,
} from '../types';
import { formatShortDate, getTripDayNumber } from './format';
import { computeMemberBalances, isEarlyLeaver, isLateJoiner } from './math';
import { computeNaiveDirectDebts, countRawExpenseObligations, simplifyDebtsOptimal } from './settlement';

export interface CategoryStat {
  category: ExpenseCategory;
  label: string;
  color: string;
  amountCents: number;
  count: number;
  percent: number;
}

export interface DayStat {
  date: string;
  label: string;
  dayNumber: number | null;
  fixedCents: number;
  onTripCents: number;
  totalCents: number;
  cumulativeCents: number;
  count: number;
}

export interface StopStat {
  stopId: string;
  stopName: string;
  amountCents: number;
  count: number;
}

export interface TripAnalytics {
  totalCents: number;
  fixedCents: number;
  onTripCents: number;
  avgPerMemberCents: number;
  avgPerDayCents: number;
  tripDaysCount: number;
  elapsedDaysWithSpend: number;
  budgetUsedPercent: number | null;
  categoryStats: CategoryStat[];
  dayStats: DayStat[];
  stopStats: StopStat[];
  balances: MemberBalance[];
  naiveDebts: Transfer[];
  rawObligationCount: number;
  fullSettlementPlan: Transfer[];
  remainingSettlementPlan: Transfer[];
  settledTotalCents: number;
  reductionPercent: number;
  overrideCount: number;
  lateJoiners: Member[];
  earlyLeavers: Member[];
  totalDistanceKm: number;
  totalTravelMinutes: number;
  zeroSumInvariantOk: boolean;
}

export function computeTripAnalytics(
  trip: Trip,
  members: Member[],
  stops: Stop[],
  expenses: Expense[],
  settlements: SettlementPayment[]
): TripAnalytics {
  let totalCents = 0;
  let fixedCents = 0;
  let onTripCents = 0;
  let overrideCount = 0;

  const catTotals = new Map<ExpenseCategory, { amt: number; count: number }>();
  const dayTotals = new Map<string, { fixed: number; onTrip: number; count: number }>();
  const stopTotals = new Map<string, { amt: number; count: number }>();

  for (const exp of expenses) {
    const amt = Math.round(exp.amount_cents);
    totalCents += amt;
    if (exp.is_fixed) fixedCents += amt;
    else onTripCents += amt;

    if (exp.splits.some((s) => s.override)) overrideCount += 1;

    const c = catTotals.get(exp.category) ?? { amt: 0, count: 0 };
    c.amt += amt;
    c.count += 1;
    catTotals.set(exp.category, c);

    const dKey = exp.spent_on.slice(0, 10);
    const d = dayTotals.get(dKey) ?? { fixed: 0, onTrip: 0, count: 0 };
    if (exp.is_fixed) d.fixed += amt;
    else d.onTrip += amt;
    d.count += 1;
    dayTotals.set(dKey, d);

    const sKey = exp.stop_id || 'unassigned';
    const s = stopTotals.get(sKey) ?? { amt: 0, count: 0 };
    s.amt += amt;
    s.count += 1;
    stopTotals.set(sKey, s);
  }

  // Category breakdown
  const categoryStats: CategoryStat[] = Array.from(catTotals.entries())
    .map(([category, v]) => {
      const meta = CATEGORY_MAP[category] ?? CATEGORY_MAP.other;
      return {
        category,
        label: meta.label,
        color: meta.color,
        amountCents: v.amt,
        count: v.count,
        percent: totalCents > 0 ? Math.round((v.amt / totalCents) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.amountCents - a.amountCents);

  // Build continuous day axis covering trip start..end plus any outside expense dates
  const dateSet = new Set<string>(Array.from(dayTotals.keys()));
  if (trip.start_date && trip.end_date) {
    const startMs = Date.parse(`${trip.start_date.slice(0, 10)}T00:00:00Z`);
    const endMs = Date.parse(`${trip.end_date.slice(0, 10)}T00:00:00Z`);
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs >= startMs) {
      const span = Math.min(31, Math.floor((endMs - startMs) / 86400000) + 1);
      for (let i = 0; i < span; i++) {
        dateSet.add(new Date(startMs + i * 86400000).toISOString().slice(0, 10));
      }
    }
  }
  const sortedDates = Array.from(dateSet).sort();
  let running = 0;
  const dayStats: DayStat[] = sortedDates.map((date) => {
    const entry = dayTotals.get(date) ?? { fixed: 0, onTrip: 0, count: 0 };
    const total = entry.fixed + entry.onTrip;
    running += total;
    const dayNum = getTripDayNumber(date, trip.start_date);
    return {
      date,
      label: dayNum && dayNum > 0 ? `Day ${dayNum} · ${formatShortDate(date)}` : formatShortDate(date),
      dayNumber: dayNum,
      fixedCents: entry.fixed,
      onTripCents: entry.onTrip,
      totalCents: total,
      cumulativeCents: running,
      count: entry.count,
    };
  });

  // Stop-wise spend breakdown preserving route order
  const orderedStops = [...stops].sort((a, b) => a.pos - b.pos);
  const stopStats: StopStat[] = [];
  for (const st of orderedStops) {
    const v = stopTotals.get(st.id);
    if (v && v.amt > 0) {
      stopStats.push({ stopId: st.id, stopName: st.name, amountCents: v.amt, count: v.count });
    }
  }
  const unassigned = stopTotals.get('unassigned');
  if (unassigned && unassigned.amt > 0) {
    stopStats.push({ stopId: 'unassigned', stopName: 'General / En-route', amountCents: unassigned.amt, count: unassigned.count });
  }

  const balances = computeMemberBalances(members, expenses, settlements);
  const netSum = balances.reduce((acc, b) => acc + b.expenseNetCents, 0);
  const naiveDebts = computeNaiveDirectDebts(expenses);
  const rawObligationCount = countRawExpenseObligations(expenses);

  const fullSettlementPlan = simplifyDebtsOptimal(
    balances.map((b) => ({ memberId: b.memberId, netCents: b.expenseNetCents }))
  );
  const remainingSettlementPlan = simplifyDebtsOptimal(
    balances.map((b) => ({ memberId: b.memberId, netCents: b.remainingNetCents }))
  );

  const settledTotalCents = settlements.reduce((acc, s) => acc + Math.round(s.amount_cents), 0);
  const baseline = Math.max(naiveDebts.length, rawObligationCount > 0 ? rawObligationCount : 0);
  const reductionPercent =
    baseline > 0 && fullSettlementPlan.length <= baseline
      ? Math.round(((baseline - fullSettlementPlan.length) / baseline) * 100)
      : 0;

  let totalDistanceKm = 0;
  let totalTravelMinutes = 0;
  for (let i = 0; i < orderedStops.length - 1; i++) {
    totalDistanceKm += orderedStops[i].distance_to_next_km ?? 0;
    totalTravelMinutes += orderedStops[i].travel_minutes_to_next ?? 0;
  }

  const tripDaysCount = Math.max(1, sortedDates.length);
  const elapsedDaysWithSpend = Math.max(1, dayTotals.size);

  return {
    totalCents,
    fixedCents,
    onTripCents,
    avgPerMemberCents: members.length > 0 ? Math.round(totalCents / members.length) : 0,
    avgPerDayCents: Math.round(totalCents / elapsedDaysWithSpend),
    tripDaysCount,
    elapsedDaysWithSpend,
    budgetUsedPercent:
      trip.budget_cents && trip.budget_cents > 0
        ? Math.round((totalCents / trip.budget_cents) * 1000) / 10
        : null,
    categoryStats,
    dayStats,
    stopStats,
    balances,
    naiveDebts,
    rawObligationCount,
    fullSettlementPlan,
    remainingSettlementPlan,
    settledTotalCents,
    reductionPercent,
    overrideCount,
    lateJoiners: members.filter((m) => isLateJoiner(m, trip.start_date)),
    earlyLeavers: members.filter((m) => isEarlyLeaver(m, trip.end_date)),
    totalDistanceKm: Math.round(totalDistanceKm),
    totalTravelMinutes: Math.round(totalTravelMinutes),
    zeroSumInvariantOk: netSum === 0,
  };
}

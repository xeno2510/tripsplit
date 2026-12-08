import { CATEGORY_MAP, CURRENCY_MAP, type CurrencyMeta } from './constants';
import type {
  EligibilityResult,
  Expense,
  ExpenseCategory,
  Member,
  MemberBalance,
  SettlementPayment,
  SplitDraftInput,
  Stop,
  Transfer,
  Trip,
} from '../types';

export function getCurrencyMeta(code: string): CurrencyMeta {
  return (
    CURRENCY_MAP[code?.toUpperCase()] ?? {
      code: code || 'INR',
      symbol: code || '₹',
      name: code || 'Currency',
      decimals: 2,
      locale: 'en-US',
      approxToINR: 1,
    }
  );
}

export function minorFactor(currency: string): number {
  const d = getCurrencyMeta(currency).decimals;
  return d === 0 ? 1 : 10 ** d;
}

/**
 * Safe string-to-minor-units parser avoiding IEEE-754 float errors
 * e.g. parseMoneyToMinor("19.99", "USD") === 1999 (never 1998)
 */
export function parseMoneyToMinor(raw: string | number, currency = 'INR'): number {
  const meta = getCurrencyMeta(currency);
  const str = String(raw ?? '')
    .replace(/,/g, '')
    .replace(/[^\d.-]/g, '')
    .trim();
  if (!str || str === '-' || str === '.') return 0;
  const neg = str.startsWith('-');
  const unsigned = neg ? str.slice(1) : str;
  const parts = unsigned.split('.');
  const intPart = parts[0] ? parseInt(parts[0], 10) : 0;
  if (!Number.isFinite(intPart)) return 0;

  if (meta.decimals === 0) {
    const val = Math.round(Number(unsigned));
    return Number.isFinite(val) ? (neg ? -val : val) : 0;
  }

  const rawFrac = (parts[1] || '').replace(/\D/g, '');
  const padded = rawFrac.padEnd(meta.decimals + 1, '0');
  const mainFrac = parseInt(padded.slice(0, meta.decimals), 10);
  const roundDigit = parseInt(padded[meta.decimals], 10);
  let total = intPart * 10 ** meta.decimals + mainFrac + (roundDigit >= 5 ? 1 : 0);
  if (neg) total = -total;
  return Number.isSafeInteger(total) ? total : 0;
}

export function minorToInputString(minorUnits: number, currency = 'INR'): string {
  const meta = getCurrencyMeta(currency);
  if (meta.decimals === 0) return String(Math.round(minorUnits));
  const factor = 10 ** meta.decimals;
  const abs = Math.abs(Math.round(minorUnits));
  const whole = Math.floor(abs / factor);
  const frac = String(abs % factor).padStart(meta.decimals, '0');
  const sign = minorUnits < 0 ? '-' : '';
  return frac === '00' ? `${sign}${whole}` : `${sign}${whole}.${frac}`;
}

export interface FormatMoneyOptions {
  signed?: boolean;
  alwaysShowDecimals?: boolean;
  compact?: boolean;
}

export function formatMoney(
  minorUnits: number,
  currency = 'INR',
  options: FormatMoneyOptions = {}
): string {
  const meta = getCurrencyMeta(currency);
  const rounded = Math.round(minorUnits);
  const factor = 10 ** meta.decimals;
  const value = Math.abs(rounded) / factor;
  const hasFraction = meta.decimals > 0 && Math.abs(rounded) % factor !== 0;

  let formatted: string;
  if (options.compact && value >= 100000 && meta.code === 'INR') {
    formatted = `${(value / 100000).toFixed(2).replace(/\.?0+$/, '')}L`;
  } else if (options.compact && value >= 10000) {
    formatted = `${(value / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  } else {
    formatted = new Intl.NumberFormat(meta.locale, {
      minimumFractionDigits: options.alwaysShowDecimals ? meta.decimals : hasFraction ? meta.decimals : 0,
      maximumFractionDigits: meta.decimals,
    }).format(value);
  }

  const sign = rounded < 0 ? '−' : options.signed && rounded > 0 ? '+' : '';
  return `${sign}${meta.symbol}${formatted}`;
}

/**
 * Deterministic exact equal split in integer minor units.
 * Distributes remainder (+1 minor unit each) deterministically sorted by memberId
 * so sum(shares) === totalCents ALWAYS with zero penny loss.
 */
export function calculateEqualSplit(
  totalCents: number,
  memberIds: string[]
): { shares: Record<string, number>; remainderCount: number } {
  const unique = Array.from(new Set(memberIds));
  if (unique.length === 0 || totalCents <= 0) {
    return { shares: {}, remainderCount: 0 };
  }
  const sorted = [...unique].sort();
  const base = Math.floor(totalCents / sorted.length);
  const rem = totalCents % sorted.length;
  const shares: Record<string, number> = {};
  sorted.forEach((id, idx) => {
    shares[id] = base + (idx < rem ? 1 : 0);
  });
  return { shares, remainderCount: rem };
}

/**
 * Hamilton's Largest Remainder Method for proportional splits (percentage or shares).
 * Guarantees integer minor units that ALWAYS sum exactly to totalCents.
 */
export function calculateProportionalSplit(
  totalCents: number,
  weights: { memberId: string; weight: number }[]
): { shares: Record<string, number>; remainderCount: number } {
  const valid = weights.filter((w) => Number.isFinite(w.weight) && w.weight >= 0);
  const sumWeight = valid.reduce((acc, w) => acc + w.weight, 0);
  if (valid.length === 0 || totalCents <= 0 || sumWeight <= 0) {
    return { shares: {}, remainderCount: 0 };
  }

  const quotas = valid.map((w) => {
    const exact = (totalCents * w.weight) / sumWeight;
    const floor = Math.floor(exact);
    return {
      memberId: w.memberId,
      floor,
      fraction: exact - floor,
    };
  });

  const floorSum = quotas.reduce((acc, q) => acc + q.floor, 0);
  let remainder = totalCents - floorSum;

  // Tie-break deterministically by memberId ascending
  const ranked = [...quotas].sort((a, b) => {
    const diff = b.fraction - a.fraction;
    if (Math.abs(diff) > 1e-12) return diff;
    return a.memberId.localeCompare(b.memberId);
  });

  const shares: Record<string, number> = {};
  quotas.forEach((q) => {
    shares[q.memberId] = q.floor;
  });

  for (let i = 0; i < remainder && i < ranked.length; i++) {
    shares[ranked[i].memberId] += 1;
  }

  return { shares, remainderCount: remainder };
}

/**
 * Extract local YYYY-MM-DD calendar date from an ISO timestamp.
 */
export function isoToLocalDate(iso: string | null | undefined): string {
  if (!iso) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getTripDayNumber(dateStr: string, tripStartDate?: string | null): number | null {
  if (!tripStartDate || !dateStr) return null;
  const a = Date.parse(`${tripStartDate.slice(0, 10)}T00:00:00Z`);
  const b = Date.parse(`${dateStr.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.floor((b - a) / 86400000) + 1;
}

export function formatShortDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const clean = dateStr.length === 10 ? `${dateStr}T12:00:00` : dateStr;
  const d = new Date(clean);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/**
 * Deterministic Late-Joiner & Early-Leaver eligibility check.
 * - Excludes members whose join date is strictly AFTER spentOn.
 * - Excludes members whose leave date is strictly BEFORE spentOn.
 * - On the exact same day, enforces exact timestamp comparison if hasExplicitTime is true.
 */
export function checkMemberEligibility(
  member: Pick<Member, 'joined_at' | 'left_at'>,
  spentOn: string,
  spentAt?: string | null,
  hasExplicitTime = false,
  tripStartDate?: string | null
): EligibilityResult {
  const expDate = spentOn.slice(0, 10);
  const joinDate = isoToLocalDate(member.joined_at);
  const joinDay = getTripDayNumber(joinDate, tripStartDate);

  if (joinDate && expDate < joinDate) {
    return {
      eligible: false,
      reason: 'joined_later',
      label: joinDay && joinDay > 0 ? `Joined Day ${joinDay} (${formatShortDate(joinDate)})` : `Joined ${formatShortDate(joinDate)}`,
    };
  }

  if (hasExplicitTime && spentAt && joinDate && expDate === joinDate) {
    const expMs = Date.parse(spentAt);
    const joinMs = Date.parse(member.joined_at);
    if (!Number.isNaN(expMs) && !Number.isNaN(joinMs) && expMs < joinMs) {
      return {
        eligible: false,
        reason: 'joined_later',
        label: `Joined later at ${formatDateTime(member.joined_at)}`,
      };
    }
  }

  if (member.left_at) {
    const leftDate = isoToLocalDate(member.left_at);
    const leftDay = getTripDayNumber(leftDate, tripStartDate);

    if (leftDate && expDate > leftDate) {
      return {
        eligible: false,
        reason: 'left_earlier',
        label: leftDay && leftDay > 0 ? `Left Day ${leftDay} (${formatShortDate(leftDate)})` : `Left ${formatShortDate(leftDate)}`,
      };
    }

    if (hasExplicitTime && spentAt && leftDate && expDate === leftDate) {
      const expMs = Date.parse(spentAt);
      const leftMs = Date.parse(member.left_at);
      if (!Number.isNaN(expMs) && !Number.isNaN(leftMs) && expMs > leftMs) {
        return {
          eligible: false,
          reason: 'left_earlier',
          label: `Left earlier at ${formatDateTime(member.left_at)}`,
        };
      }
    }
  }

  return { eligible: true, reason: 'eligible', label: 'Eligible' };
}

export function isLateJoiner(member: Member, tripStartDate: string | null): boolean {
  if (!tripStartDate) return false;
  return isoToLocalDate(member.joined_at) > tripStartDate.slice(0, 10);
}

export function isEarlyLeaver(member: Member, tripEndDate: string | null): boolean {
  if (!member.left_at) return false;
  if (!tripEndDate) return true;
  return isoToLocalDate(member.left_at) <= tripEndDate.slice(0, 10);
}

/**
 * Exact integer-cents validation for split rows.
 */
export function validateSplitsSum(
  totalCents: number,
  splits: SplitDraftInput[]
): { valid: boolean; sumCents: number; diffCents: number } {
  const sumCents = splits.reduce((acc, s) => acc + Math.round(s.share_cents), 0);
  const diffCents = totalCents - sumCents;
  const allNonNeg = splits.every((s) => Number.isInteger(s.share_cents) && s.share_cents >= 0);
  return {
    valid: splits.length > 0 && totalCents > 0 && allNonNeg && diffCents === 0,
    sumCents,
    diffCents,
  };
}

/**
 * Compute running per-member balances.
 * Self-paid shares naturally cancel out because paidCents adds full expense amount
 * and consumedCents adds payer's own share: net = paid - consumed.
 */
export function computeMemberBalances(
  members: Member[],
  expenses: Expense[],
  settlements: SettlementPayment[] = []
): MemberBalance[] {
  const map = new Map<string, MemberBalance>();
  for (const m of members) {
    map.set(m.id, {
      memberId: m.id,
      name: m.name,
      role: m.role,
      avatarColor: m.avatar_color,
      upiId: m.upi_id,
      joinedAt: m.joined_at,
      leftAt: m.left_at,
      paidCents: 0,
      consumedCents: 0,
      expenseNetCents: 0,
      settledOutCents: 0,
      settledInCents: 0,
      remainingNetCents: 0,
      expenseCount: 0,
      overrideCount: 0,
    });
  }

  for (const exp of expenses) {
    const payer = map.get(exp.payer_id);
    if (payer) {
      payer.paidCents += Math.round(exp.amount_cents);
    }
    const seen = new Set<string>();
    for (const sp of exp.splits) {
      const rec = map.get(sp.member_id);
      if (rec) {
        rec.consumedCents += Math.round(sp.share_cents);
        if (sp.override) rec.overrideCount += 1;
        if (!seen.has(sp.member_id)) {
          rec.expenseCount += 1;
          seen.add(sp.member_id);
        }
      }
    }
  }

  for (const pay of settlements) {
    const from = map.get(pay.from_member_id);
    const to = map.get(pay.to_member_id);
    const amt = Math.round(pay.amount_cents);
    if (from) from.settledOutCents += amt;
    if (to) to.settledInCents += amt;
  }

  return Array.from(map.values()).map((b) => {
    const expenseNetCents = b.paidCents - b.consumedCents;
    const remainingNetCents = expenseNetCents + b.settledOutCents - b.settledInCents;
    return {
      ...b,
      expenseNetCents,
      remainingNetCents,
    };
  });
}

/**
 * Compute pairwise direct IOUs before multi-party debt simplification.
 * Nets opposite arrows between the same two people (A->B and B->A),
 * while preserving cycles like A->B->C->A so users can visually see what
 * debt simplification collapses!
 */
export function computeNaiveDirectDebts(expenses: Expense[]): Transfer[] {
  const directed = new Map<string, number>();
  for (const exp of expenses) {
    for (const sp of exp.splits) {
      if (sp.member_id === exp.payer_id || sp.share_cents <= 0) continue;
      const key = `${sp.member_id}::${exp.payer_id}`;
      directed.set(key, (directed.get(key) ?? 0) + Math.round(sp.share_cents));
    }
  }

  const visited = new Set<string>();
  const result: Transfer[] = [];
  for (const [key, ab] of directed.entries()) {
    const [a, b] = key.split('::');
    const pairKey = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (visited.has(pairKey)) continue;
    visited.add(pairKey);
    const ba = directed.get(`${b}::${a}`) ?? 0;
    if (ab > ba) {
      result.push({ fromId: a, toId: b, amountCents: ab - ba });
    } else if (ba > ab) {
      result.push({ fromId: b, toId: a, amountCents: ba - ab });
    }
  }

  return result.sort((x, y) => y.amountCents - x.amountCents);
}

/**
 * Count raw un-netted split obligations (every split row where member !== payer).
 */
export function countRawExpenseObligations(expenses: Expense[]): number {
  let count = 0;
  for (const exp of expenses) {
    for (const sp of exp.splits) {
      if (sp.member_id !== exp.payer_id && sp.share_cents > 0) count += 1;
    }
  }
  return count;
}

function settleComponentGreedy(nodes: { id: string; net: number }[]): Transfer[] {
  const debtors = nodes
    .filter((n) => n.net < 0)
    .map((n) => ({ id: n.id, amt: -n.net }))
    .sort((a, b) => b.amt - a.amt || a.id.localeCompare(b.id));
  const creditors = nodes
    .filter((n) => n.net > 0)
    .map((n) => ({ id: n.id, amt: n.net }))
    .sort((a, b) => b.amt - a.amt || a.id.localeCompare(b.id));

  const out: Transfer[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const pay = Math.min(debtors[i].amt, creditors[j].amt);
    if (pay > 0) {
      out.push({ fromId: debtors[i].id, toId: creditors[j].id, amountCents: pay });
    }
    debtors[i].amt -= pay;
    creditors[j].amt -= pay;
    if (debtors[i].amt === 0) i++;
    if (creditors[j].amt === 0) j++;
  }
  return out;
}

/**
 * Mathematically OPTIMAL minimum-transaction debt simplifier.
 * Given net balances (positive = owed money, negative = owes money, sum = 0):
 * 1. Exact pair cancellation (if A owes X and B is owed X -> 1 tx eliminates 2 nodes).
 * 2. For <= 14 remaining non-zero members, runs Bitmask Subset-Sum DP to maximize
 *    the number K of disjoint zero-sum subsets, producing exactly (M - K) transfers —
 *    provably the global minimum number of transactions!
 * 3. For > 14 non-zero members, runs deterministic greedy max-debtor -> max-creditor.
 */
export function simplifyDebtsOptimal(
  balances: { memberId: string; netCents: number }[]
): Transfer[] {
  const nonZero = balances
    .map((b) => ({ id: b.memberId, net: Math.round(b.netCents) }))
    .filter((b) => b.net !== 0)
    .sort((a, b) => a.net - b.net || a.id.localeCompare(b.id));

  if (nonZero.length <= 1) return [];

  const transfers: Transfer[] = [];

  // Phase 1: Exact equal-and-opposite pair matching (always optimal in minimum-cash-flow!)
  const used = new Array<boolean>(nonZero.length).fill(false);
  for (let i = 0; i < nonZero.length; i++) {
    if (used[i] || nonZero[i].net >= 0) continue;
    for (let j = nonZero.length - 1; j > i; j--) {
      if (used[j] || nonZero[j].net <= 0) continue;
      if (nonZero[i].net + nonZero[j].net === 0) {
        used[i] = true;
        used[j] = true;
        transfers.push({
          fromId: nonZero[i].id,
          toId: nonZero[j].id,
          amountCents: nonZero[j].net,
        });
        break;
      }
    }
  }

  const rem = nonZero.filter((_, idx) => !used[idx]);
  if (rem.length === 0) {
    return transfers.sort((a, b) => b.amountCents - a.amountCents);
  }

  // Verify sum === 0 before exact DP
  const totalSum = rem.reduce((acc, r) => acc + r.net, 0);
  if (totalSum !== 0 || rem.length > 14) {
    transfers.push(...settleComponentGreedy(rem));
    return transfers.sort((a, b) => b.amountCents - a.amountCents);
  }

  // Phase 2: Exact Bitmask DP for maximum disjoint zero-sum partition
  const n = rem.length;
  const fullMask = (1 << n) - 1;
  const subsetSum = new Float64Array(1 << n);
  for (let mask = 1; mask <= fullMask; mask++) {
    const lsb = mask & -mask;
    const bit = Math.clz32(lsb) ^ 31;
    subsetSum[mask] = subsetSum[mask ^ lsb] + rem[bit].net;
  }

  const dp = new Int8Array(1 << n);
  const parent = new Int32Array(1 << n);
  parent.fill(-1);

  for (let mask = 1; mask <= fullMask; mask++) {
    if (subsetSum[mask] !== 0) continue;
    dp[mask] = 1;
    parent[mask] = mask;
    // Iterate non-empty proper submasks containing the lowest set bit to avoid duplicates
    const lsb = mask & -mask;
    for (let sub = (mask - 1) & mask; sub > 0; sub = (sub - 1) & mask) {
      if ((sub & lsb) === 0) continue;
      if (subsetSum[sub] === 0) {
        const rest = mask ^ sub;
        const candidate = dp[sub] + dp[rest];
        if (candidate > dp[mask]) {
          dp[mask] = candidate;
          parent[mask] = sub;
        }
      }
    }
  }

  // Reconstruct minimal zero-sum components
  const components: number[] = [];
  const stack: number[] = [fullMask];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    if (cur === 0) continue;
    const p = parent[cur];
    if (p === -1 || p === cur) {
      components.push(cur);
    } else {
      stack.push(p);
      stack.push(cur ^ p);
    }
  }

  for (const compMask of components) {
    const nodes: { id: string; net: number }[] = [];
    for (let i = 0; i < n; i++) {
      if (compMask & (1 << i)) nodes.push(rem[i]);
    }
    transfers.push(...settleComponentGreedy(nodes));
  }

  return transfers.sort((a, b) => b.amountCents - a.amountCents || a.fromId.localeCompare(b.fromId));
}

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

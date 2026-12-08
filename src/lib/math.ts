import type {
  EligibilityResult,
  Expense,
  Member,
  MemberBalance,
  SettlementPayment,
  SplitDraftInput,
} from '../types';
import { formatDateTime, formatShortDate, getTripDayNumber, isoToLocalDate } from './format';

export {
  getCurrencyMeta,
  minorFactor,
  parseMoneyToMinor,
  minorToInputString,
  formatMoney,
  isoToLocalDate,
  getTripDayNumber,
  formatShortDate,
  formatDateTime,
} from './format';
export {
  computeNaiveDirectDebts,
  countRawExpenseObligations,
  simplifyDebtsOptimal,
} from './settlement';
export {
  computeTripAnalytics,
  type CategoryStat,
  type DayStat,
  type StopStat,
  type TripAnalytics,
} from './analytics';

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
  const remainder = totalCents - floorSum;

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

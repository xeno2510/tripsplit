import type { Expense, Transfer } from '../types';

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

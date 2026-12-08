import {
  calculateEqualSplit,
  calculateProportionalSplit,
  minorFactor,
  parseMoneyToMinor,
} from './math';
import type { SplitType } from '../types';

export interface SplitComputationInput {
  splitType: SplitType;
  totalCents: number;
  selectedIds: string[];
  baseCurrency: string;
  exactInputs: Record<string, string>;
  pctInputs: Record<string, string>;
  shareInputs: Record<string, string>;
}

export interface SplitComputationResult {
  shares: Record<string, number>;
  remainderCount: number;
  pctSum: number;
  weightSum: number;
}

/**
 * Converts an entered amount in `origCurrency` into integer minor units of `baseCurrency`
 * using the supplied positive exchange rate.
 */
export function convertAmountToBaseMinor(
  rawAmount: string,
  origCurrency: string,
  baseCurrency: string,
  fxRateRaw: string
): { origCents: number; baseCents: number; rate: number } {
  const origCents = parseMoneyToMinor(rawAmount, origCurrency);
  if (origCurrency === baseCurrency) {
    return { origCents, baseCents: origCents, rate: 1 };
  }
  const parsedRate = Number.parseFloat(fxRateRaw);
  const rate = Number.isFinite(parsedRate) && parsedRate > 0 ? parsedRate : 0;
  if (origCents <= 0 || rate <= 0) {
    return { origCents, baseCents: 0, rate };
  }
  const origMajor = origCents / minorFactor(origCurrency);
  const baseCents = Math.round(origMajor * rate * minorFactor(baseCurrency));
  return { origCents, baseCents, rate };
}

/**
 * Computes deterministic integer minor-unit splits for all four supported split modes:
 * `equal`, `exact`, `percentage`, and `shares` (Hamilton largest-remainder tie-breaking).
 */
export function computeDraftSplitShares(input: SplitComputationInput): SplitComputationResult {
  const { splitType, totalCents, selectedIds, baseCurrency, exactInputs, pctInputs, shareInputs } =
    input;

  if (selectedIds.length === 0 || totalCents <= 0) {
    return { shares: {}, remainderCount: 0, pctSum: 0, weightSum: 0 };
  }

  if (splitType === 'equal') {
    const eq = calculateEqualSplit(totalCents, selectedIds);
    return {
      shares: eq.shares,
      remainderCount: eq.remainderCount,
      pctSum: 100,
      weightSum: selectedIds.length,
    };
  }

  if (splitType === 'exact') {
    const shares: Record<string, number> = {};
    for (const id of selectedIds) {
      shares[id] = parseMoneyToMinor(exactInputs[id] ?? '', baseCurrency);
    }
    return { shares, remainderCount: 0, pctSum: 0, weightSum: 0 };
  }

  if (splitType === 'percentage') {
    const items: { memberId: string; weight: number }[] = [];
    let pctSum = 0;
    for (const id of selectedIds) {
      const val = Number.parseFloat(pctInputs[id] ?? '0');
      const safe = Number.isFinite(val) && val > 0 ? val : 0;
      items.push({ memberId: id, weight: safe });
      pctSum += safe;
    }
    const roundedPct = Math.round(pctSum * 100) / 100;
    if (pctSum <= 0) {
      return {
        shares: Object.fromEntries(selectedIds.map((id) => [id, 0])),
        remainderCount: 0,
        pctSum: 0,
        weightSum: 0,
      };
    }
    const res = calculateProportionalSplit(totalCents, items);
    return { shares: res.shares, remainderCount: res.remainderCount, pctSum: roundedPct, weightSum: pctSum };
  }

  // 'shares' weighted mode
  const items: { memberId: string; weight: number }[] = [];
  let weightSum = 0;
  for (const id of selectedIds) {
    const val = Number.parseFloat(shareInputs[id] ?? '1');
    const safe = Number.isFinite(val) && val > 0 ? val : 0;
    items.push({ memberId: id, weight: safe });
    weightSum += safe;
  }
  if (weightSum <= 0) {
    return {
      shares: Object.fromEntries(selectedIds.map((id) => [id, 0])),
      remainderCount: 0,
      pctSum: 100,
      weightSum: 0,
    };
  }
  const res = calculateProportionalSplit(totalCents, items);
  return { shares: res.shares, remainderCount: res.remainderCount, pctSum: 100, weightSum };
}

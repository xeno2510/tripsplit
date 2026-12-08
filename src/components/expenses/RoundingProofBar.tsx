import React from 'react';
import { Sparkles } from 'lucide-react';
import { formatMoney } from '../../lib/math';
import type { SplitType } from '../../types';
import { cn } from '../ui';

interface RoundingProofBarProps {
  totalCents: number;
  sumCents: number;
  diffCents: number;
  valid: boolean;
  splitType: SplitType;
  pctSum: number;
  remainderCount: number;
  baseCurrency: string;
}

/** Deterministic integer sum & rounding proof indicator rendered inside the Expense Drawer. */
export const RoundingProofBar: React.FC<RoundingProofBarProps> = ({
  totalCents,
  sumCents,
  diffCents,
  valid,
  splitType,
  pctSum,
  remainderCount,
  baseCurrency,
}) => {
  if (totalCents <= 0) return null;
  const pctOk = splitType !== 'percentage' || Math.abs(pctSum - 100) <= 0.05;
  const allOk = valid && pctOk;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'rounded-xl border px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2',
        allOk
          ? 'border-emerald-200 bg-tealdeep-50/60 text-tealdeep-700'
          : 'border-rose-200 bg-rose-50 text-rose-800'
      )}
    >
      <span className="font-mono tabular-nums font-semibold">
        Sum: {formatMoney(sumCents, baseCurrency, { alwaysShowDecimals: true })} /{' '}
        {formatMoney(totalCents, baseCurrency, { alwaysShowDecimals: true })}
        {splitType === 'percentage' ? ` (${pctSum}%)` : ''}
      </span>
      <span className="text-[11px]">
        {allOk ? (
          remainderCount > 0 ? (
            <span className="inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              Exact +{remainderCount} minor unit{remainderCount > 1 ? 's' : ''} balanced
            </span>
          ) : (
            'Exact match ✓'
          )
        ) : splitType === 'percentage' && Math.abs(pctSum - 100) > 0.05 ? (
          `${(100 - pctSum).toFixed(1)}% remaining`
        ) : diffCents > 0 ? (
          `${formatMoney(diffCents, baseCurrency, { alwaysShowDecimals: true })} left`
        ) : (
          `${formatMoney(Math.abs(diffCents), baseCurrency, { alwaysShowDecimals: true })} over`
        )}
      </span>
    </div>
  );
};

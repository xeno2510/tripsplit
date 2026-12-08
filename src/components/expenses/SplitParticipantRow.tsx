import React from 'react';
import { Check, Lock, ShieldAlert } from 'lucide-react';
import { formatMoney, minorToInputString, parseMoneyToMinor } from '../../lib/math';
import type { EligibilityResult, Member, SplitType } from '../../types';
import { Avatar, Badge, cn } from '../ui';

interface SplitParticipantRowProps {
  member: Member;
  elig: EligibilityResult;
  isSelected: boolean;
  isAdmin: boolean;
  isPayer: boolean;
  splitType: SplitType;
  shareCents: number;
  baseCurrency: string;
  currencySymbol: string;
  diffCents: number;
  exactValue: string;
  pctValue: string;
  shareWeight: number;
  onToggle: (member: Member) => void;
  onExactChange: (value: string) => void;
  onPctChange: (value: string) => void;
  onShareWeightChange: (nextWeight: number) => void;
}

/** Single participant eligibility toggle and mode-aware split input row inside the Expense Drawer. */
export const SplitParticipantRow: React.FC<SplitParticipantRowProps> = ({
  member,
  elig,
  isSelected,
  isAdmin,
  isPayer,
  splitType,
  shareCents,
  baseCurrency,
  currencySymbol,
  diffCents,
  exactValue,
  pctValue,
  shareWeight,
  onToggle,
  onExactChange,
  onPctChange,
  onShareWeightChange,
}) => {
  const isOverridden = !elig.eligible && isSelected;

  return (
    <div
      className={cn(
        'flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2 transition-all',
        isOverridden
          ? 'border-amber-300 bg-amber-50/70'
          : isSelected
            ? 'border-sandstone bg-white shadow-sm'
            : 'border-sandstone/60 bg-alabaster/60 opacity-75'
      )}
    >
      <button
        type="button"
        onClick={() => onToggle(member)}
        aria-pressed={isSelected}
        className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
      >
        <span
          className={cn(
            'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors',
            isOverridden
              ? 'border-amber-600 bg-amber-600 text-white'
              : isSelected
                ? 'border-terra-600 bg-terra-600 text-white'
                : !elig.eligible && !isAdmin
                  ? 'border-sanddark bg-linen text-stonewarm'
                  : 'border-sanddark bg-white'
          )}
        >
          {isSelected ? (
            <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />
          ) : !elig.eligible && !isAdmin ? (
            <Lock className="w-2.5 h-2.5" aria-hidden="true" />
          ) : null}
        </span>
        <Avatar name={member.name} color={member.avatar_color} size="xs" dimmed={!isSelected} />
        <div className="min-w-0">
          <div className="text-xs font-semibold text-ink truncate flex items-center gap-1.5">
            <span>{member.name}</span>
            {isPayer && (
              <span className="text-[9px] font-bold uppercase tracking-wide text-tealdeep-700 bg-tealdeep-50 px-1.5 py-0.2 rounded-full">
                Payer
              </span>
            )}
          </div>
          {!elig.eligible && (
            <div className="text-[10px] text-amber-800 flex items-center gap-1">
              {isOverridden ? (
                <>
                  <ShieldAlert className="w-2.5 h-2.5" aria-hidden="true" />
                  Admin override · {elig.label}
                </>
              ) : (
                <span>
                  {elig.label}
                  {isAdmin ? ' · tap to override' : ''}
                </span>
              )}
            </div>
          )}
        </div>
      </button>

      {isSelected ? (
        <div className="shrink-0 flex items-center gap-1.5">
          {splitType === 'exact' && (
            <>
              <div className="relative">
                <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] font-mono text-stonewarm">
                  {currencySymbol}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  aria-label={`Exact share for ${member.name}`}
                  value={exactValue}
                  onChange={(e) => onExactChange(e.target.value)}
                  placeholder="0"
                  className="w-24 rounded-lg border border-sandstone bg-alabaster pl-5 pr-2 py-1 text-right text-xs font-mono tabular-nums text-ink focus:border-terra-500 focus:bg-white focus:outline-none"
                />
              </div>
              {diffCents !== 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const cur = parseMoneyToMinor(exactValue || '0', baseCurrency);
                    const next = Math.max(0, cur + diffCents);
                    onExactChange(minorToInputString(next, baseCurrency));
                  }}
                  title="Assign remaining difference to this person"
                  className="text-[10px] font-medium px-1.5 py-1 rounded bg-linen hover:bg-terra-100 text-terra-700"
                >
                  Fit
                </button>
              )}
            </>
          )}

          {splitType === 'percentage' && (
            <div className="flex items-center gap-1.5">
              <div className="relative">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  aria-label={`Percentage share for ${member.name}`}
                  value={pctValue}
                  onChange={(e) => onPctChange(e.target.value)}
                  className="w-16 rounded-lg border border-sandstone bg-alabaster pl-2 pr-5 py-1 text-right text-xs font-mono tabular-nums text-ink focus:border-terra-500 focus:bg-white focus:outline-none"
                />
                <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-stonewarm">
                  %
                </span>
              </div>
              <span className="w-16 text-right text-[11px] font-mono tabular-nums text-slatewarm">
                {formatMoney(shareCents, baseCurrency)}
              </span>
            </div>
          )}

          {splitType === 'shares' && (
            <div className="flex items-center gap-1.5">
              <div className="inline-flex items-center rounded-lg border border-sandstone bg-alabaster">
                <button
                  type="button"
                  aria-label={`Decrease share weight for ${member.name}`}
                  onClick={() => onShareWeightChange(Math.max(0.5, shareWeight - 0.5))}
                  className="px-1.5 py-0.5 text-xs text-slatewarm hover:text-ink"
                >
                  −
                </button>
                <span className="px-1.5 text-[11px] font-mono tabular-nums font-semibold text-ink">
                  {shareWeight}×
                </span>
                <button
                  type="button"
                  aria-label={`Increase share weight for ${member.name}`}
                  onClick={() => onShareWeightChange(shareWeight + 0.5)}
                  className="px-1.5 py-0.5 text-xs text-slatewarm hover:text-ink"
                >
                  +
                </button>
              </div>
              <span className="w-16 text-right text-[11px] font-mono tabular-nums text-slatewarm">
                {formatMoney(shareCents, baseCurrency)}
              </span>
            </div>
          )}

          {splitType === 'equal' && (
            <span className="text-xs font-mono font-semibold tabular-nums text-ink">
              {formatMoney(shareCents, baseCurrency)}
            </span>
          )}
        </div>
      ) : (
        <span className="text-[11px] text-stonewarm shrink-0">
          {!elig.eligible && isAdmin ? (
            <Badge tone="amber" className="text-[10px]">
              Override
            </Badge>
          ) : (
            'Excluded'
          )}
        </span>
      )}
    </div>
  );
};

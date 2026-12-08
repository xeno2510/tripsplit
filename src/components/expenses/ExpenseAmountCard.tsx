import React from 'react';
import { Globe } from 'lucide-react';
import { CURRENCIES, getSuggestedFxRate } from '../../lib/constants';
import { formatMoney } from '../../lib/math';
import { cn } from '../ui';

interface ExpenseAmountCardProps {
  amountInput: string;
  inputSymbol: string;
  baseCurrency: string;
  origCurrency: string;
  useForeignCurrency: boolean;
  fxRateInput: string;
  totalCents: number;
  onAmountChange: (value: string) => void;
  onToggleForeignCurrency: (next: boolean) => void;
  onOrigCurrencyChange: (code: string, suggestedRate: string) => void;
  onFxRateChange: (rate: string) => void;
}

/** High-tap-target amount input card with optional multi-currency FX conversion lock. */
export const ExpenseAmountCard: React.FC<ExpenseAmountCardProps> = ({
  amountInput,
  inputSymbol,
  baseCurrency,
  origCurrency,
  useForeignCurrency,
  fxRateInput,
  totalCents,
  onAmountChange,
  onToggleForeignCurrency,
  onOrigCurrencyChange,
  onFxRateChange,
}) => (
  <div className="rounded-2xl border border-sandstone bg-alabaster p-4">
    <div className="flex items-center justify-between mb-1.5">
      <label
        htmlFor="expense-amount-input"
        className="text-[11px] font-bold uppercase tracking-wider text-stonewarm"
      >
        Amount ({useForeignCurrency ? origCurrency : baseCurrency})
      </label>
      <button
        type="button"
        onClick={() => onToggleForeignCurrency(!useForeignCurrency)}
        className={cn(
          'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium border transition-colors',
          useForeignCurrency
            ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
            : 'border-sandstone bg-white text-stonewarm hover:text-ink'
        )}
      >
        <Globe className="w-3 h-3" aria-hidden="true" />
        {useForeignCurrency ? 'Foreign FX On' : 'Foreign currency?'}
      </button>
    </div>

    <div className="flex items-baseline gap-2">
      <span className="font-mono text-2xl font-semibold text-stonewarm" aria-hidden="true">
        {inputSymbol}
      </span>
      <input
        id="expense-amount-input"
        type="text"
        inputMode="decimal"
        required
        maxLength={16}
        value={amountInput}
        onChange={(e) => onAmountChange(e.target.value)}
        placeholder="0.00"
        className="w-full bg-transparent font-mono text-3xl font-bold text-ink tabular-nums placeholder:text-sanddark focus:outline-none"
      />
    </div>

    {useForeignCurrency && (
      <div className="mt-3 pt-3 border-t border-sandstone grid grid-cols-2 gap-2.5 text-xs">
        <div>
          <label
            htmlFor="expense-paid-currency"
            className="text-[10px] font-semibold text-stonewarm uppercase"
          >
            Paid Currency
          </label>
          <select
            id="expense-paid-currency"
            value={origCurrency}
            onChange={(e) => {
              const code = e.target.value;
              onOrigCurrencyChange(code, String(getSuggestedFxRate(code, baseCurrency)));
            }}
            className="mt-0.5 w-full rounded-lg border border-sandstone bg-white px-2.5 py-1.5 text-xs font-medium text-ink"
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({c.symbol}) — {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor="expense-fx-rate"
            className="text-[10px] font-semibold text-stonewarm uppercase"
          >
            1 {origCurrency} = ? {baseCurrency}
          </label>
          <input
            id="expense-fx-rate"
            type="number"
            step="any"
            min="0.0001"
            value={fxRateInput}
            onChange={(e) => onFxRateChange(e.target.value)}
            className="mt-0.5 w-full rounded-lg border border-sandstone bg-white px-2.5 py-1.5 text-xs font-mono tabular-nums text-ink"
          />
        </div>
        <div className="col-span-2 flex items-center justify-between rounded-lg bg-white border border-sandstone px-2.5 py-1.5 text-xs">
          <span className="text-stonewarm">Locked base amount ({baseCurrency}):</span>
          <strong className="font-mono tabular-nums text-ink">
            {formatMoney(totalCents, baseCurrency, { alwaysShowDecimals: true })}
          </strong>
        </div>
      </div>
    )}
  </div>
);

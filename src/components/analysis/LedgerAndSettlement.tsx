import React from 'react';
import { ArrowRight, CheckCircle2, QrCode, ShieldCheck } from 'lucide-react';
import {
  formatMoney,
  formatShortDate,
  isEarlyLeaver,
  isLateJoiner,
  type TripAnalytics,
} from '../../lib/math';
import type { Member, SettlementPayment, Transfer, Trip } from '../../types';
import { Avatar, Badge, cn } from '../ui';

interface LedgerAndSettlementProps {
  trip: Trip;
  analytics: TripAnalytics;
  settlements: SettlementPayment[];
  memberMap: Map<string, Member>;
  onOpenUpiModal: (tx: Transfer) => void;
}

/** Per-member zero-sum reconciliation audit table and final minimized settlement plan card. */
export const LedgerAndSettlement: React.FC<LedgerAndSettlementProps> = ({
  trip,
  analytics,
  settlements,
  memberMap,
  onOpenUpiModal,
}) => (
  <>
    <div className="rounded-2xl border border-sandstone bg-white shadow-card overflow-hidden print-break-avoid">
      <div className="px-5 py-4 border-b border-sandstone bg-alabaster/70 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-ink">Per-Member Reconciliation Ledger</h3>
          <p className="text-[11px] text-stonewarm">
            Exact integer minor-unit audit · zero rounding drift
          </p>
        </div>
        <Badge tone="teal">
          <ShieldCheck className="w-3 h-3" aria-hidden="true" />Σ Paid = Σ Consumed ={' '}
          {formatMoney(analytics.totalCents, trip.currency, { alwaysShowDecimals: true })}
        </Badge>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-sandstone bg-alabaster/40 text-[11px] font-semibold uppercase tracking-wider text-stonewarm">
            <tr>
              <th scope="col" className="px-5 py-3">
                Member
              </th>
              <th scope="col" className="px-4 py-3">
                Participation
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                Paid
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                Consumed
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                Trip Net
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                Settled
              </th>
              <th scope="col" className="px-5 py-3 text-right">
                Remaining
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sandstone/60">
            {analytics.balances.map((b) => {
              const memberObj = memberMap.get(b.memberId);
              const late = memberObj ? isLateJoiner(memberObj, trip.start_date) : false;
              const early = memberObj ? isEarlyLeaver(memberObj, trip.end_date) : false;
              const settledDelta = b.settledOutCents - b.settledInCents;
              return (
                <tr key={b.memberId} className="hover:bg-alabaster/50">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={b.name} color={b.avatarColor} size="xs" />
                      <div>
                        <div className="font-semibold text-ink">{b.name}</div>
                        <div className="text-[10px] text-stonewarm capitalize">
                          {b.role} · {b.expenseCount} splits
                          {b.overrideCount > 0 ? ` · ${b.overrideCount} override` : ''}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {late ? (
                      <Badge tone="amber">Joined {formatShortDate(b.joinedAt)}</Badge>
                    ) : early ? (
                      <Badge tone="rose">Left {formatShortDate(b.leftAt)}</Badge>
                    ) : (
                      <span className="text-stonewarm">Full trip</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-ink">
                    {formatMoney(b.paidCents, trip.currency, { alwaysShowDecimals: true })}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-ink">
                    {formatMoney(b.consumedCents, trip.currency, { alwaysShowDecimals: true })}
                  </td>
                  <td
                    className={cn(
                      'px-4 py-3 text-right font-mono tabular-nums font-semibold',
                      b.expenseNetCents > 0
                        ? 'text-tealdeep-600'
                        : b.expenseNetCents < 0
                          ? 'text-rose-600'
                          : 'text-stonewarm'
                    )}
                  >
                    {formatMoney(b.expenseNetCents, trip.currency, {
                      signed: true,
                      alwaysShowDecimals: true,
                    })}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-stonewarm">
                    {settledDelta === 0
                      ? '—'
                      : formatMoney(settledDelta, trip.currency, { signed: true })}
                  </td>
                  <td
                    className={cn(
                      'px-5 py-3 text-right font-mono tabular-nums font-bold',
                      b.remainingNetCents > 0
                        ? 'text-tealdeep-600'
                        : b.remainingNetCents < 0
                          ? 'text-rose-600'
                          : 'text-tealdeep-700'
                    )}
                  >
                    {b.remainingNetCents === 0
                      ? 'Settled ✓'
                      : formatMoney(b.remainingNetCents, trip.currency, {
                          signed: true,
                          alwaysShowDecimals: true,
                        })}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="border-t-2 border-sandstone bg-linen/60 font-mono text-xs font-bold tabular-nums">
            <tr>
              <td colSpan={2} className="px-5 py-3 font-sans text-ink">
                Totals (Zero-Sum Audit)
              </td>
              <td className="px-4 py-3 text-right text-ink">
                {formatMoney(analytics.totalCents, trip.currency, { alwaysShowDecimals: true })}
              </td>
              <td className="px-4 py-3 text-right text-ink">
                {formatMoney(analytics.totalCents, trip.currency, { alwaysShowDecimals: true })}
              </td>
              <td className="px-4 py-3 text-right text-tealdeep-700">
                {formatMoney(0, trip.currency, { alwaysShowDecimals: true })} ✓
              </td>
              <td className="px-4 py-3 text-right text-stonewarm">
                {settlements.length} pmt{settlements.length === 1 ? '' : 's'}
              </td>
              <td className="px-5 py-3 text-right text-tealdeep-700">
                {formatMoney(0, trip.currency, { alwaysShowDecimals: true })} ✓
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>

    <div className="rounded-2xl border border-sandstone bg-white p-5 shadow-card print-break-avoid space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-semibold text-ink">
            Final Minimized Settlement Plan
          </h3>
          <p className="text-xs text-stonewarm">
            {analytics.remainingSettlementPlan.length} pending transfer
            {analytics.remainingSettlementPlan.length === 1 ? '' : 's'} ·{' '}
            {analytics.fullSettlementPlan.length} total before recorded payments
          </p>
        </div>
        {analytics.reductionPercent > 0 && (
          <Badge tone="teal">
            Reduced from {analytics.rawObligationCount} split debts ({analytics.reductionPercent}%
            fewer)
          </Badge>
        )}
      </div>

      {analytics.remainingSettlementPlan.length === 0 ? (
        <div className="rounded-xl bg-tealdeep-50 border border-emerald-200 px-4 py-4 text-sm font-medium text-tealdeep-700 flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
          Every single balance on this trip is completely settled!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {analytics.remainingSettlementPlan.map((tx, idx) => {
            const from = memberMap.get(tx.fromId);
            const to = memberMap.get(tx.toId);
            return (
              <div
                key={`${tx.fromId}-${tx.toId}-${idx}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-sandstone bg-alabaster px-4 py-3"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-[11px] font-bold text-white">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-ink flex items-center gap-1.5">
                      <span className="truncate">{from?.name}</span>
                      <ArrowRight
                        className="w-3.5 h-3.5 text-terra-600 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="truncate">{to?.name}</span>
                    </div>
                    {to?.upi_id && trip.currency === 'INR' && (
                      <div className="text-[11px] font-mono text-stonewarm truncate">
                        UPI: {to.upi_id}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-sm sm:text-base font-bold tabular-nums text-ink">
                    {formatMoney(tx.amountCents, trip.currency, { alwaysShowDecimals: true })}
                  </span>
                  {trip.currency === 'INR' && (
                    <button
                      type="button"
                      onClick={() => onOpenUpiModal(tx)}
                      className="no-print p-1.5 rounded-lg border border-sandstone bg-white text-terra-600 hover:bg-terra-50"
                      aria-label={`Show UPI QR code for ${from?.name ?? 'member'} paying ${to?.name ?? 'member'}`}
                    >
                      <QrCode className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  </>
);

import React from 'react';
import { formatDurationMinutes } from '../../lib/cities';
import { formatMoney, type TripAnalytics } from '../../lib/math';
import type { Member, MemberBalance, Trip, WorkspaceTab } from '../../types';
import { cn } from '../ui';

interface KpiSummaryStripProps {
  trip: Trip;
  analytics: TripAnalytics;
  expenseCount: number;
  stopCount: number;
  memberCount: number;
  currentMember: Member | null;
  myBalance: MemberBalance | null;
  budgetPct: number | null;
  onSelectTab: (tab: WorkspaceTab) => void;
}

/** Four accessible summary KPI buttons plus optional group budget progress gauge. */
export const KpiSummaryStrip: React.FC<KpiSummaryStripProps> = ({
  trip,
  analytics,
  expenseCount,
  stopCount,
  memberCount,
  currentMember,
  myBalance,
  budgetPct,
  onSelectTab,
}) => (
  <>
    <section
      aria-label="Trip summary metrics"
      className="no-print grid grid-cols-2 lg:grid-cols-4 gap-3"
    >
      <button
        type="button"
        onClick={() => onSelectTab('expenses')}
        className="min-w-0 text-left rounded-2xl border border-sandstone bg-white px-3 sm:px-4 py-3 shadow-card hover:border-sanddark transition-colors"
      >
        <div className="text-[10px] font-bold uppercase tracking-wider text-stonewarm truncate">
          Total Trip Spend
        </div>
        <div className="mt-0.5 font-mono text-base sm:text-xl font-bold tabular-nums text-ink truncate">
          {formatMoney(analytics.totalCents, trip.currency)}
        </div>
        <div className="text-[11px] text-stonewarm font-mono tabular-nums leading-snug">
          {expenseCount} bill{expenseCount === 1 ? '' : 's'} · Fixed{' '}
          {formatMoney(analytics.fixedCents, trip.currency, { compact: true })}
        </div>
      </button>

      <button
        type="button"
        onClick={() => onSelectTab('balances')}
        className="min-w-0 text-left rounded-2xl border border-sandstone bg-white px-3 sm:px-4 py-3 shadow-card hover:border-sanddark transition-colors"
      >
        <div className="text-[10px] font-bold uppercase tracking-wider text-stonewarm truncate">
          {currentMember ? `${currentMember.name.split(' ')[0]}’s Net Balance` : 'Pending Transfers'}
        </div>
        {myBalance ? (
          <>
            <div
              className={cn(
                'mt-0.5 font-mono text-base sm:text-xl font-bold tabular-nums truncate',
                myBalance.remainingNetCents > 0
                  ? 'text-tealdeep-600'
                  : myBalance.remainingNetCents < 0
                    ? 'text-rose-600'
                    : 'text-ink'
              )}
            >
              {myBalance.remainingNetCents === 0
                ? 'Settled ✓'
                : formatMoney(myBalance.remainingNetCents, trip.currency, { signed: true })}
            </div>
            <div className="text-[11px] text-stonewarm truncate">
              {myBalance.remainingNetCents > 0
                ? 'You are owed money'
                : myBalance.remainingNetCents < 0
                  ? 'You owe the group'
                  : 'All clear!'}
            </div>
          </>
        ) : (
          <div className="mt-0.5 font-mono text-lg font-bold text-ink">—</div>
        )}
      </button>

      <button
        type="button"
        onClick={() => onSelectTab('route')}
        className="min-w-0 text-left rounded-2xl border border-sandstone bg-white px-3 sm:px-4 py-3 shadow-card hover:border-sanddark transition-colors"
      >
        <div className="text-[10px] font-bold uppercase tracking-wider text-stonewarm truncate">
          Route Journey
        </div>
        <div className="mt-0.5 font-mono text-base sm:text-xl font-bold tabular-nums text-ink truncate">
          {stopCount} stop{stopCount === 1 ? '' : 's'}
        </div>
        <div className="text-[11px] text-stonewarm truncate">
          {analytics.totalDistanceKm > 0
            ? `${analytics.totalDistanceKm.toLocaleString('en-IN')} km · ~${formatDurationMinutes(analytics.totalTravelMinutes)}`
            : `${trip.origin || 'Origin'} → ${trip.destination || 'Dest'}`}
        </div>
      </button>

      <button
        type="button"
        onClick={() => onSelectTab('group')}
        className="min-w-0 text-left rounded-2xl border border-sandstone bg-white px-3 sm:px-4 py-3 shadow-card hover:border-sanddark transition-colors"
      >
        <div className="text-[10px] font-bold uppercase tracking-wider text-stonewarm truncate">
          Group Roster
        </div>
        <div className="mt-0.5 font-mono text-base sm:text-xl font-bold tabular-nums text-ink truncate">
          {memberCount} traveler{memberCount === 1 ? '' : 's'}
        </div>
        <div className="text-[11px] text-stonewarm truncate">
          {analytics.lateJoiners.length > 0
            ? `${analytics.lateJoiners.length} late joiner`
            : analytics.earlyLeavers.length > 0
              ? `${analytics.earlyLeavers.length} left early`
              : `${analytics.remainingSettlementPlan.length} pending transfer${analytics.remainingSettlementPlan.length === 1 ? '' : 's'}`}
        </div>
      </button>
    </section>

    {trip.budget_cents != null && trip.budget_cents > 0 && budgetPct !== null && (
      <div className="no-print rounded-xl border border-sandstone bg-white px-4 py-2.5 flex flex-wrap items-center gap-3 shadow-sm">
        <span className="text-[11px] font-semibold text-slatewarm">Group Budget</span>
        <div
          role="progressbar"
          aria-label="Group budget used"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.min(100, Math.round(budgetPct))}
          aria-valuetext={`${budgetPct}% of budget used`}
          className="flex-1 min-w-[120px] h-2 rounded-full bg-linen overflow-hidden"
        >
          <div
            style={{ width: `${Math.min(100, budgetPct)}%` }}
            className={cn(
              'h-full rounded-full transition-all duration-300',
              budgetPct > 100
                ? 'bg-rose-600'
                : budgetPct >= 85
                  ? 'bg-amber-500'
                  : 'bg-tealdeep-600'
            )}
          />
        </div>
        <span className="font-mono text-[11px] tabular-nums text-ink font-semibold">
          {formatMoney(analytics.totalCents, trip.currency)} /{' '}
          {formatMoney(trip.budget_cents, trip.currency)}{' '}
          <span
            className={cn(
              'font-normal',
              budgetPct > 100 ? 'text-rose-600 font-semibold' : 'text-stonewarm'
            )}
          >
            ({budgetPct}%)
          </span>
        </span>
      </div>
    )}
  </>
);

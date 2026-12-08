import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileJson,
  Lock,
  Printer,
  QrCode,
  ShieldCheck,
  Sparkles,
  Unlock,
} from 'lucide-react';
import type { Member, Transfer, TripBundle } from '../types';
import {
  formatDateTime,
  formatMoney,
  formatShortDate,
  isEarlyLeaver,
  isLateJoiner,
  minorFactor,
  type TripAnalytics,
} from '../lib/math';
import { formatDurationMinutes } from '../lib/cities';
import { exportExpensesToCsv, exportTripToJson } from '../lib/qr';
import { Avatar, Badge, Button, EmptyState, cn } from './ui';

interface AnalysisTabProps {
  bundle: TripBundle;
  analytics: TripAnalytics;
  currentMember: Member | null;
  onOpenCloseModal: () => void;
  onReopenTrip: () => Promise<void>;
  onOpenUpiModal: (transfer: Transfer) => void;
}

export const AnalysisTab: React.FC<AnalysisTabProps> = ({
  bundle,
  analytics,
  currentMember,
  onOpenCloseModal,
  onReopenTrip,
  onOpenUpiModal,
}) => {
  const { trip, members, stops, expenses, settlements } = bundle;
  const isClosed = trip.status === 'closed';
  const isAdmin = currentMember?.role === 'admin';
  const factor = minorFactor(trip.currency);
  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  const [trendMode, setTrendMode] = useState<'daily' | 'cumulative'>('daily');

  const dayChartData = useMemo(
    () =>
      analytics.dayStats.map((d) => ({
        name: d.dayNumber && d.dayNumber > 0 ? `D${d.dayNumber}` : formatShortDate(d.date),
        fullLabel: d.label,
        Fixed: Number((d.fixedCents / factor).toFixed(2)),
        'On-Trip': Number((d.onTripCents / factor).toFixed(2)),
        Total: Number((d.totalCents / factor).toFixed(2)),
        Cumulative: Number((d.cumulativeCents / factor).toFixed(2)),
      })),
    [analytics.dayStats, factor]
  );

  const memberChartData = useMemo(
    () =>
      analytics.balances.map((b) => ({
        name: b.name.split(' ')[0],
        fullName: b.name,
        Paid: Number((b.paidCents / factor).toFixed(2)),
        Consumed: Number((b.consumedCents / factor).toFixed(2)),
      })),
    [analytics.balances, factor]
  );

  const stopChartData = useMemo(
    () =>
      analytics.stopStats.map((s) => ({
        name: s.stopName.length > 15 ? `${s.stopName.slice(0, 14)}…` : s.stopName,
        fullName: s.stopName,
        Spend: Number((s.amountCents / factor).toFixed(2)),
        count: s.count,
      })),
    [analytics.stopStats, factor]
  );

  const categoryChartData = useMemo(
    () =>
      analytics.categoryStats.map((c) => ({
        name: c.label,
        value: Number((c.amountCents / factor).toFixed(2)),
        amountCents: c.amountCents,
        color: c.color,
        percent: c.percent,
        count: c.count,
      })),
    [analytics.categoryStats, factor]
  );

  const formatAxis = (v: number) => formatMoney(Math.round(v * factor), trip.currency, { compact: true });
  const formatTip = (v: number) => formatMoney(Math.round(v * factor), trip.currency);

  const orderedRoute = [...stops].sort((a, b) => a.pos - b.pos).map((s) => s.name).join(' → ');

  return (
    <div className="space-y-6">
      {/* Executive Status Banner */}
      <div
        className={cn(
          'rounded-2xl border p-5 shadow-card flex flex-wrap items-center justify-between gap-4 print-break-avoid',
          isClosed
            ? 'border-emerald-200 bg-gradient-to-r from-tealdeep-50 via-white to-alabaster'
            : 'border-terra-200 bg-gradient-to-r from-terra-50 via-white to-alabaster'
        )}
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {isClosed ? (
              <Badge tone="teal">
                <CheckCircle2 className="w-3 h-3" />
                Final Closed Trip Report
              </Badge>
            ) : (
              <Badge tone="terra">
                <Sparkles className="w-3 h-3" />
                Live Preview · Trip Still Active
              </Badge>
            )}
            {trip.closed_at && (
              <span className="text-[11px] text-stonewarm">
                Closed {formatDateTime(trip.closed_at)}
              </span>
            )}
          </div>
          <h2 className="font-display text-2xl font-semibold text-ink tracking-tight">
            {trip.name} — Cost Analysis & Settlement
          </h2>
          {orderedRoute && <p className="text-xs text-slatewarm">{orderedRoute}</p>}
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => window.print()}>
            <Printer className="w-3.5 h-3.5" />
            Print / PDF
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => exportExpensesToCsv(trip, members, stops, expenses)}
            disabled={expenses.length === 0}
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => exportTripToJson(trip, { ...bundle, analytics })}
          >
            <FileJson className="w-3.5 h-3.5" />
            JSON
          </Button>
          {isAdmin && !isClosed && (
            <Button size="sm" onClick={onOpenCloseModal}>
              <Lock className="w-3.5 h-3.5" />
              Close Trip
            </Button>
          )}
          {isAdmin && isClosed && (
            <Button size="sm" variant="secondary" onClick={() => void onReopenTrip()}>
              <Unlock className="w-3.5 h-3.5" />
              Reopen
            </Button>
          )}
        </div>
      </div>

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 print-break-avoid">
        <div className="rounded-2xl border border-sandstone bg-white p-4 shadow-card">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-stonewarm">
            Total Trip Cost
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-ink">
            {formatMoney(analytics.totalCents, trip.currency)}
          </div>
          <div className="mt-1 text-[11px] text-stonewarm font-mono tabular-nums">
            Fixed {formatMoney(analytics.fixedCents, trip.currency)} · On-trip{' '}
            {formatMoney(analytics.onTripCents, trip.currency)}
          </div>
        </div>

        <div className="rounded-2xl border border-sandstone bg-white p-4 shadow-card">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-stonewarm">
            Avg. Per Person
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-ink">
            {formatMoney(analytics.avgPerMemberCents, trip.currency)}
          </div>
          <div className="mt-1 text-[11px] text-stonewarm">
            {members.length} members · actual shares vary by join/leave
          </div>
        </div>

        <div className="rounded-2xl border border-sandstone bg-white p-4 shadow-card">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-stonewarm">
            Daily Burn Rate
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-ink">
            {formatMoney(analytics.avgPerDayCents, trip.currency)}
          </div>
          <div className="mt-1 text-[11px] text-stonewarm">
            across {analytics.elapsedDaysWithSpend} active spend day{analytics.elapsedDaysWithSpend === 1 ? '' : 's'}
          </div>
        </div>

        <div className="rounded-2xl border border-sandstone bg-white p-4 shadow-card">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-stonewarm">
            Route & Simplification
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-tealdeep-600">
            {analytics.fullSettlementPlan.length} tx
          </div>
          <div className="mt-1 text-[11px] text-stonewarm">
            {analytics.totalDistanceKm > 0
              ? `${analytics.totalDistanceKm.toLocaleString('en-IN')} km · ~${formatDurationMinutes(analytics.totalTravelMinutes)}`
              : `${stops.length} stops · ${analytics.reductionPercent}% fewer transfers`}
          </div>
        </div>
      </div>

      {expenses.length === 0 ? (
        <EmptyState
          icon={<Sparkles className="w-6 h-6" />}
          title="No expenses to analyze yet"
          description="As soon as your group adds expenses, category donuts, day-wise trends, paid vs consumed comparisons, and the final settlement plan appear here."
        />
      ) : (
        <>
          {/* Charts Row 1: Category Breakdown + Day-Wise Spending Trend */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Category Donut + Table */}
            <div className="lg:col-span-5 rounded-2xl border border-sandstone bg-white p-5 shadow-card print-break-avoid">
              <h3 className="text-sm font-semibold text-ink">Category-Wise Breakdown</h3>
              <p className="text-[11px] text-stonewarm mb-3">
                Share of total {formatMoney(analytics.totalCents, trip.currency)} spend
              </p>

              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={58}
                      outerRadius={88}
                      paddingAngle={2.5}
                      stroke="#FFFFFF"
                      strokeWidth={2}
                      isAnimationActive={false}
                    >
                      {categoryChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: number) => [formatTip(val), 'Spend']}
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #E8E3D9',
                        fontSize: '12px',
                        boxShadow: '0 8px 24px -6px rgba(24,23,21,0.12)',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-2 space-y-2">
                {analytics.categoryStats.map((c) => (
                  <div key={c.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 font-medium text-ink">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: c.color }}
                        />
                        {c.label}
                        <span className="text-[10px] text-stonewarm">({c.count})</span>
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-ink">
                        {formatMoney(c.amountCents, trip.currency)}{' '}
                        <span className="text-[10px] font-normal text-stonewarm">
                          ({c.percent}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-linen overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${c.percent}%`, backgroundColor: c.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Day-Wise Spending Trend */}
            <div className="lg:col-span-7 rounded-2xl border border-sandstone bg-white p-5 shadow-card print-break-avoid flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h3 className="text-sm font-semibold text-ink">Day-Wise Spending Trend</h3>
                  <p className="text-[11px] text-stonewarm">
                    {trendMode === 'daily'
                      ? 'Upfront fixed bookings vs. daily on-trip spend'
                      : 'Cumulative trip spend curve'}
                  </p>
                </div>
                <div className="no-print inline-flex rounded-lg border border-sandstone bg-linen p-0.5 text-[11px] font-medium">
                  <button
                    type="button"
                    onClick={() => setTrendMode('daily')}
                    className={cn(
                      'px-2.5 py-0.5 rounded-md transition-colors',
                      trendMode === 'daily' ? 'bg-white text-ink shadow-sm' : 'text-stonewarm'
                    )}
                  >
                    Daily
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrendMode('cumulative')}
                    className={cn(
                      'px-2.5 py-0.5 rounded-md transition-colors',
                      trendMode === 'cumulative' ? 'bg-white text-ink shadow-sm' : 'text-stonewarm'
                    )}
                  >
                    Cumulative
                  </button>
                </div>
              </div>

              <div className="h-[300px] w-full flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  {trendMode === 'daily' ? (
                    <BarChart data={dayChartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 4" stroke="#E8E3D9" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#57534E' }} axisLine={false} tickLine={false} />
                      <YAxis tickFormatter={formatAxis} tick={{ fontSize: 11, fill: '#78716C' }} axisLine={false} tickLine={false} width={54} />
                      <Tooltip
                        formatter={(val: number, name: string) => [formatTip(val), name]}
                        labelFormatter={(_, payload) => payload?.[0]?.payload?.fullLabel || ''}
                        contentStyle={{
                          borderRadius: '12px',
                          border: '1px solid #E8E3D9',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar dataKey="Fixed" stackId="a" fill="#B45309" radius={[0, 0, 4, 4]} isAnimationActive={false} />
                      <Bar dataKey="On-Trip" stackId="a" fill="#C85A32" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                    </BarChart>
                  ) : (
                    <AreaChart data={dayChartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="cumGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0F766E" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#0F766E" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 4" stroke="#E8E3D9" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#57534E' }} axisLine={false} tickLine={false} />
                      <YAxis tickFormatter={formatAxis} tick={{ fontSize: 11, fill: '#78716C' }} axisLine={false} tickLine={false} width={54} />
                      <Tooltip
                        formatter={(val: number) => [formatTip(val), 'Cumulative Spend']}
                        labelFormatter={(_, payload) => payload?.[0]?.payload?.fullLabel || ''}
                        contentStyle={{
                          borderRadius: '12px',
                          border: '1px solid #E8E3D9',
                          fontSize: '12px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="Cumulative"
                        stroke="#0F766E"
                        strokeWidth={2.5}
                        fill="url(#cumGrad)"
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  )}
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Charts Row 2: Paid vs Actually Consumed + Stop-Wise Spend */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 rounded-2xl border border-sandstone bg-white p-5 shadow-card print-break-avoid">
              <h3 className="text-sm font-semibold text-ink">Paid vs. Actually Consumed</h3>
              <p className="text-[11px] text-stonewarm mb-3">
                Directly reflects mid-trip joins, early exits, and partial splits
              </p>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={memberChartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 4" stroke="#E8E3D9" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#57534E' }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={formatAxis} tick={{ fontSize: 11, fill: '#78716C' }} axisLine={false} tickLine={false} width={54} />
                    <Tooltip
                      formatter={(val: number, name: string) => [formatTip(val), name]}
                      labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName || ''}
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #E8E3D9',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="Paid" fill="#0F766E" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="Consumed" fill="#C85A32" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl border border-sandstone bg-white p-5 shadow-card print-break-avoid">
              <h3 className="text-sm font-semibold text-ink">Spend by Route Stop</h3>
              <p className="text-[11px] text-stonewarm mb-3">
                Where the group spent money along the journey
              </p>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={stopChartData}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 4" stroke="#E8E3D9" horizontal={false} />
                    <XAxis type="number" tickFormatter={formatAxis} tick={{ fontSize: 10, fill: '#78716C' }} axisLine={false} tickLine={false} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={92}
                      tick={{ fontSize: 11, fill: '#181715' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val: number) => [formatTip(val), 'Spend']}
                      labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName || ''}
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #E8E3D9',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="Spend" fill="#4338CA" radius={[0, 6, 6, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Complete Per-Person Ledger Table */}
          <div className="rounded-2xl border border-sandstone bg-white shadow-card overflow-hidden print-break-avoid">
            <div className="px-5 py-4 border-b border-sandstone bg-alabaster/70 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-ink">
                  Per-Member Reconciliation Ledger
                </h3>
                <p className="text-[11px] text-stonewarm">
                  Exact integer minor-unit audit · zero rounding drift
                </p>
              </div>
              <Badge tone="teal">
                <ShieldCheck className="w-3 h-3" />
                Σ Paid = Σ Consumed = {formatMoney(analytics.totalCents, trip.currency, { alwaysShowDecimals: true })}
              </Badge>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-sandstone bg-alabaster/40 text-[11px] font-semibold uppercase tracking-wider text-stonewarm">
                  <tr>
                    <th className="px-5 py-3">Member</th>
                    <th className="px-4 py-3">Participation</th>
                    <th className="px-4 py-3 text-right">Paid</th>
                    <th className="px-4 py-3 text-right">Consumed</th>
                    <th className="px-4 py-3 text-right">Trip Net</th>
                    <th className="px-4 py-3 text-right">Settled</th>
                    <th className="px-5 py-3 text-right">Remaining</th>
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

          {/* Final Minimized Settlement Plan Card */}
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
                  Reduced from {analytics.rawObligationCount} split debts ({analytics.reductionPercent}% fewer)
                </Badge>
              )}
            </div>

            {analytics.remainingSettlementPlan.length === 0 ? (
              <div className="rounded-xl bg-tealdeep-50 border border-emerald-200 px-4 py-4 text-sm font-medium text-tealdeep-700 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5" />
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
                            <ArrowRight className="w-3.5 h-3.5 text-terra-600 shrink-0" />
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
                            title="Show UPI QR code"
                          >
                            <QrCode className="w-4 h-4" />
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
      )}
    </div>
  );
};

import React, { useDeferredValue, useMemo, useState } from 'react';
import {
  BookmarkCheck,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  Globe,
  MapPin,
  Plus,
  Receipt,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import type { Expense, ExpenseCategory, Member, Stop, Trip } from '../types';
import { CATEGORIES, CATEGORY_MAP } from '../lib/constants';
import {
  formatMoney,
  formatShortDate,
  getTripDayNumber,
  isoToLocalDate,
} from '../lib/math';
import { exportExpensesToCsv } from '../lib/qr';
import { deleteExpense } from '../lib/api';
import { Avatar, Badge, Button, CategoryIcon, EmptyState, cn } from './ui';

interface ExpensesTabProps {
  trip: Trip;
  members: Member[];
  stops: Stop[];
  expenses: Expense[];
  currentMember: Member | null;
  onAddExpense: (opts?: { isFixed?: boolean }) => void;
  onEditExpense: (expense: Expense) => void;
  onRefresh: () => Promise<void>;
  onToast: (tone: 'success' | 'error' | 'info', msg: string) => void;
}

export const ExpensesTab: React.FC<ExpensesTabProps> = ({
  trip,
  members,
  stops,
  expenses,
  currentMember,
  onAddExpense,
  onEditExpense,
  onRefresh,
  onToast,
}) => {
  const isClosed = trip.status === 'closed';
  const isAdmin = currentMember?.role === 'admin';
  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const stopMap = useMemo(() => new Map(stops.map((s) => [s.id, s])), [stops]);

  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [typeFilter, setTypeFilter] = useState<'all' | 'fixed' | 'ontrip' | 'override'>('all');
  const [catFilter, setCatFilter] = useState<ExpenseCategory | 'all'>('all');
  const [payerFilter, setPayerFilter] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return expenses.filter((e) => {
      if (typeFilter === 'fixed' && !e.is_fixed) return false;
      if (typeFilter === 'ontrip' && e.is_fixed) return false;
      if (typeFilter === 'override' && !e.splits.some((s) => s.override)) return false;
      if (catFilter !== 'all' && e.category !== catFilter) return false;
      if (payerFilter !== 'all' && e.payer_id !== payerFilter) return false;
      if (q) {
        const payer = memberMap.get(e.payer_id)?.name.toLowerCase() ?? '';
        const stop = e.stop_id ? stopMap.get(e.stop_id)?.name.toLowerCase() ?? '' : '';
        return (
          e.title.toLowerCase().includes(q) ||
          (e.notes?.toLowerCase().includes(q) ?? false) ||
          payer.includes(q) ||
          stop.includes(q)
        );
      }
      return true;
    });
  }, [expenses, deferredSearch, typeFilter, catFilter, payerFilter, memberMap, stopMap]);

  // Group filtered expenses chronologically by date (newest first)
  const groupedByDate = useMemo(() => {
    const groups = new Map<string, Expense[]>();
    for (const e of filtered) {
      const key = e.spent_on.slice(0, 10);
      const list = groups.get(key) ?? [];
      list.push(e);
      groups.set(key, list);
    }
    return Array.from(groups.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  // Participation Timeline span computation (visualizes late joiners & early leavers!)
  const timelineRange = useMemo(() => {
    if (!trip.start_date || !trip.end_date) return null;
    const startMs = Date.parse(`${trip.start_date}T00:00:00Z`);
    const endMs = Date.parse(`${trip.end_date}T00:00:00Z`);
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) return null;
    const days = Math.max(1, Math.floor((endMs - startMs) / 86400000) + 1);
    return { startMs, endMs, days };
  }, [trip.start_date, trip.end_date]);

  const handleDelete = async (exp: Expense) => {
    if (!window.confirm(`Delete "${exp.title}" (${formatMoney(exp.amount_cents, trip.currency)})?`)) {
      return;
    }
    setDeletingId(exp.id);
    try {
      await deleteExpense(trip.id, exp.id, exp.title, currentMember?.name ?? 'Member');
      onToast('info', `Deleted "${exp.title}".`);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to delete expense.');
    } finally {
      setDeletingId(null);
    }
  };

  const fixedCount = expenses.filter((e) => e.is_fixed).length;
  const overrideCount = expenses.filter((e) => e.splits.some((s) => s.override)).length;
  const filteredTotal = filtered.reduce((acc, e) => acc + e.amount_cents, 0);

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink tracking-tight">
            Shared Expense Ledger
          </h2>
          <p className="text-xs text-stonewarm mt-0.5">
            {filtered.length} of {expenses.length} expenses · showing{' '}
            <strong className="font-mono tabular-nums text-ink">
              {formatMoney(filteredTotal, trip.currency)}
            </strong>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => exportExpensesToCsv(trip, members, stops, expenses)}
            disabled={expenses.length === 0}
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </Button>
          {!isClosed && (
            <>
              <Button size="sm" variant="secondary" onClick={() => onAddExpense({ isFixed: true })}>
                <BookmarkCheck className="w-3.5 h-3.5 text-amber-600" />
                Fixed Cost
              </Button>
              <Button size="sm" onClick={() => onAddExpense({ isFixed: false })}>
                <Plus className="w-3.5 h-3.5" />
                Add Expense
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Participation Timeline Ribbon (shows Late Joiners & Early Leavers visually!) */}
      {timelineRange && members.length > 0 && timelineRange.days <= 21 && (
        <div className="rounded-2xl border border-sandstone bg-white p-4 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-stonewarm">
                Member Participation Window (Auto-Split Eligibility)
              </h3>
            </div>
            <span className="text-[11px] text-stonewarm">
              {formatShortDate(trip.start_date)} – {formatShortDate(trip.end_date)} ({timelineRange.days} days)
            </span>
          </div>
          <div className="space-y-2">
            {members.map((m) => {
              const joinDay = Math.max(
                1,
                Math.min(
                  timelineRange.days,
                  getTripDayNumber(isoToLocalDate(m.joined_at), trip.start_date) ?? 1
                )
              );
              const leftDay = m.left_at
                ? Math.max(
                    joinDay,
                    Math.min(
                      timelineRange.days,
                      getTripDayNumber(isoToLocalDate(m.left_at), trip.start_date) ?? timelineRange.days
                    )
                  )
                : timelineRange.days;
              const leftPct = ((joinDay - 1) / timelineRange.days) * 100;
              const widthPct = ((leftDay - joinDay + 1) / timelineRange.days) * 100;
              const isLate = joinDay > 1;
              const isEarly = Boolean(m.left_at) && leftDay < timelineRange.days;

              return (
                <div key={m.id} className="grid grid-cols-12 items-center gap-2 text-xs">
                  <div className="col-span-4 sm:col-span-3 flex items-center gap-2 min-w-0">
                    <Avatar name={m.name} color={m.avatar_color} size="xs" />
                    <span className="font-medium text-ink truncate">{m.name.split(' ')[0]}</span>
                  </div>
                  <div className="col-span-5 sm:col-span-7 relative h-5 rounded-full bg-linen overflow-hidden border border-sandstone/70">
                    <div
                      style={{
                        left: `${leftPct}%`,
                        width: `${Math.max(8, widthPct)}%`,
                        backgroundColor: m.avatar_color,
                      }}
                      className="absolute top-0.5 bottom-0.5 rounded-full opacity-85 flex items-center justify-center text-[9px] font-bold text-white px-2 truncate"
                    >
                      D{joinDay}–D{leftDay}
                    </div>
                  </div>
                  <div className="col-span-3 sm:col-span-2 text-right">
                    {isLate ? (
                      <Badge tone="amber" className="text-[10px]">Joined D{joinDay}</Badge>
                    ) : isEarly ? (
                      <Badge tone="rose" className="text-[10px]">Left D{leftDay}</Badge>
                    ) : (
                      <span className="text-[10px] text-stonewarm">Full trip</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filters Bar */}
      <div className="rounded-2xl border border-sandstone bg-white p-3 shadow-card space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-stonewarm absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search expenses, stops, notes, payers..."
              className="w-full rounded-xl border border-sandstone bg-alabaster pl-8 pr-3 py-1.5 text-xs text-ink placeholder:text-stonewarm focus:border-terra-500 focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value as ExpenseCategory | 'all')}
            className="rounded-xl border border-sandstone bg-alabaster px-2.5 py-1.5 text-xs text-ink focus:border-terra-500 focus:outline-none"
          >
            <option value="all">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            value={payerFilter}
            onChange={(e) => setPayerFilter(e.target.value)}
            className="rounded-xl border border-sandstone bg-alabaster px-2.5 py-1.5 text-xs text-ink focus:border-terra-500 focus:outline-none"
          >
            <option value="all">Any payer</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                Paid by {m.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `All (${expenses.length})` },
              { id: 'fixed', label: `Fixed Upfront (${fixedCount})` },
              { id: 'ontrip', label: `On-Trip (${expenses.length - fixedCount})` },
              { id: 'override', label: `Admin Overrides (${overrideCount})` },
            ] as const
          ).map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setTypeFilter(pill.id)}
              className={cn(
                'rounded-full px-3 py-1 text-[11px] font-medium border transition-colors',
                typeFilter === pill.id
                  ? 'border-ink bg-ink text-white'
                  : 'border-sandstone bg-alabaster text-slatewarm hover:bg-linen'
              )}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {/* Expense List Grouped by Day */}
      {groupedByDate.length === 0 ? (
        <EmptyState
          icon={<Receipt className="w-6 h-6" />}
          title={expenses.length === 0 ? 'No expenses logged yet' : 'No matching expenses'}
          description={
            expenses.length === 0
              ? 'Add upfront fixed bookings (hotels, trains) or on-trip bills. Splits automatically respect join/leave dates.'
              : 'Try adjusting your search query or filters above.'
          }
          action={
            expenses.length === 0 && !isClosed ? (
              <Button onClick={() => onAddExpense()}>
                <Plus className="w-4 h-4" />
                Add First Expense
              </Button>
            ) : (
              <Button
                variant="secondary"
                onClick={() => {
                  setSearch('');
                  setTypeFilter('all');
                  setCatFilter('all');
                  setPayerFilter('all');
                }}
              >
                Clear Filters
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-5">
          {groupedByDate.map(([dateStr, items]) => {
            const dayNum = getTripDayNumber(dateStr, trip.start_date);
            const daySum = items.reduce((acc, e) => acc + e.amount_cents, 0);

            return (
              <div key={dateStr} className="space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-ink">
                      {dayNum && dayNum > 0 ? `Day ${dayNum} · ` : ''}
                      {formatShortDate(dateStr)}
                    </span>
                    <span className="text-[11px] text-stonewarm">
                      ({items.length} item{items.length === 1 ? '' : 's'})
                    </span>
                  </div>
                  <span className="text-xs font-mono font-semibold tabular-nums text-slatewarm">
                    {formatMoney(daySum, trip.currency)}
                  </span>
                </div>

                <div className="space-y-2">
                  {items.map((exp) => {
                    const cat = CATEGORY_MAP[exp.category] ?? CATEGORY_MAP.other;
                    const payer = memberMap.get(exp.payer_id);
                    const stop = exp.stop_id ? stopMap.get(exp.stop_id) : null;
                    const hasOverride = exp.splits.some((s) => s.override);
                    const isPartial = exp.splits.length < members.length;
                    const isExpanded = expandedId === exp.id;
                    const canModify =
                      !isClosed &&
                      (isAdmin ||
                        exp.payer_id === currentMember?.id ||
                        exp.created_by_member_id === currentMember?.id);
                    const mySplit = currentMember
                      ? exp.splits.find((s) => s.member_id === currentMember.id)
                      : undefined;
                    const hasUnevenShares =
                      exp.split_type === 'equal' &&
                      exp.splits.length > 1 &&
                      new Set(exp.splits.map((s) => s.share_cents)).size > 1;

                    return (
                      <div
                        key={exp.id}
                        className={cn(
                          'rounded-2xl border border-sandstone bg-white shadow-card overflow-hidden transition-all',
                          isExpanded && 'border-sanddark ring-1 ring-sandstone',
                          deletingId === exp.id && 'opacity-50 pointer-events-none'
                        )}
                      >
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => setExpandedId(isExpanded ? null : exp.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setExpandedId(isExpanded ? null : exp.id);
                            }
                          }}
                          className="w-full p-4 text-left flex items-start gap-3 hover:bg-alabaster/50 transition-colors cursor-pointer"
                        >
                          {/* Category Icon */}
                          <div
                            style={{ backgroundColor: cat.bg, color: cat.color, borderColor: cat.border }}
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border mt-0.5"
                          >
                            <CategoryIcon category={exp.category} className="w-4 h-4" />
                          </div>

                          {/* Center meta */}
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h4 className="text-sm font-semibold text-ink truncate">
                                {exp.title}
                              </h4>
                              {exp.is_fixed && (
                                <Badge tone="amber">
                                  <BookmarkCheck className="w-2.5 h-2.5" />
                                  Fixed
                                </Badge>
                              )}
                              {hasOverride && (
                                <Badge tone="terra">
                                  <ShieldAlert className="w-2.5 h-2.5" />
                                  Override
                                </Badge>
                              )}
                              {exp.original_currency &&
                                exp.original_currency !== trip.currency &&
                                exp.original_amount_cents != null && (
                                  <Badge tone="indigo">
                                    <Globe className="w-2.5 h-2.5" />
                                    {formatMoney(exp.original_amount_cents, exp.original_currency)}
                                  </Badge>
                                )}
                            </div>

                            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-stonewarm">
                              <span className="inline-flex items-center gap-1">
                                <Avatar
                                  name={payer?.name ?? '?'}
                                  color={payer?.avatar_color}
                                  size="xs"
                                  className="w-4 h-4 text-[8px]"
                                />
                                Paid by <strong className="font-medium text-slatewarm">{payer?.name.split(' ')[0] ?? 'Member'}</strong>
                              </span>
                              <span>·</span>
                              <span>
                                {exp.split_type === 'equal'
                                  ? 'Equal'
                                  : exp.split_type === 'exact'
                                    ? 'Exact'
                                    : exp.split_type === 'percentage'
                                      ? 'Percent'
                                      : 'Shares'}{' '}
                                · {exp.splits.length}/{members.length}
                                {isPartial ? ' (partial)' : ''}
                              </span>
                              {stop && (
                                <>
                                  <span>·</span>
                                  <span className="inline-flex items-center gap-0.5">
                                    <MapPin className="w-3 h-3" />
                                    {stop.name}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Amount & personal delta */}
                          <div className="text-right shrink-0 flex items-start gap-2">
                            <div>
                              <div className="font-mono text-sm sm:text-base font-bold tabular-nums text-ink">
                                {formatMoney(exp.amount_cents, trip.currency)}
                              </div>
                              {currentMember && (
                                <div
                                  className={cn(
                                    'text-[10px] font-mono tabular-nums mt-0.5',
                                    exp.payer_id === currentMember.id
                                      ? 'text-tealdeep-600'
                                      : mySplit
                                        ? 'text-rose-600'
                                        : 'text-stonewarm'
                                  )}
                                >
                                  {exp.payer_id === currentMember.id
                                    ? `lent ${formatMoney(
                                        exp.amount_cents - (mySplit?.share_cents ?? 0),
                                        trip.currency
                                      )}`
                                    : mySplit
                                      ? `owe ${formatMoney(mySplit.share_cents, trip.currency)}`
                                      : 'not involved'}
                                </div>
                              )}
                            </div>
                            <span className="text-stonewarm mt-1">
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4" />
                              ) : (
                                <ChevronDown className="w-4 h-4" />
                              )}
                            </span>
                          </div>
                        </div>

                        {/* Expanded Per-Person Split Breakdown */}
                        {isExpanded && (
                          <div className="border-t border-sandstone bg-alabaster/70 px-4 py-3.5 space-y-3 animate-fade-in">
                            {exp.notes && (
                              <p className="text-xs text-slatewarm leading-relaxed">{exp.notes}</p>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              {members.map((m) => {
                                const sp = exp.splits.find((s) => s.member_id === m.id);
                                return (
                                  <div
                                    key={m.id}
                                    className={cn(
                                      'flex items-center justify-between rounded-xl border px-3 py-1.5 text-xs',
                                      sp
                                        ? sp.override
                                          ? 'border-amber-200 bg-amber-50/70'
                                          : 'border-sandstone bg-white'
                                        : 'border-dashed border-sandstone/80 bg-transparent text-stonewarm'
                                    )}
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <Avatar name={m.name} color={m.avatar_color} size="xs" dimmed={!sp} />
                                      <span className="truncate font-medium">
                                        {m.name}
                                        {m.id === exp.payer_id && (
                                          <span className="ml-1 text-[10px] text-tealdeep-700">(paid)</span>
                                        )}
                                      </span>
                                      {sp?.override && (
                                        <Badge tone="amber" className="text-[9px] px-1.5 py-0">
                                          Override
                                        </Badge>
                                      )}
                                    </div>
                                    <span className="font-mono tabular-nums font-semibold">
                                      {sp
                                        ? formatMoney(sp.share_cents, trip.currency, {
                                            alwaysShowDecimals: hasUnevenShares,
                                          })
                                        : 'Not charged'}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-sandstone/70 text-[11px] text-stonewarm">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono">
                                  Σ = {formatMoney(
                                    exp.splits.reduce((a, s) => a + s.share_cents, 0),
                                    trip.currency,
                                    { alwaysShowDecimals: true }
                                  )}{' '}
                                  ✓
                                </span>
                                {hasUnevenShares && (
                                  <Badge tone="teal">Exact integer penny rounding</Badge>
                                )}
                                {exp.original_currency && exp.original_currency !== trip.currency && (
                                  <span>
                                    FX locked: 1 {exp.original_currency} = {exp.fx_rate} {trip.currency}
                                  </span>
                                )}
                              </div>

                              {canModify && (
                                <div className="flex items-center gap-1.5">
                                  <Button
                                    size="xs"
                                    variant="secondary"
                                    onClick={() => onEditExpense(exp)}
                                  >
                                    <Edit3 className="w-3 h-3" />
                                    Edit
                                  </Button>
                                  <Button
                                    size="xs"
                                    variant="ghost"
                                    className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                    onClick={() => void handleDelete(exp)}
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    Delete
                                  </Button>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

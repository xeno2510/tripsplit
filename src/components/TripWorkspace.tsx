import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  ChevronDown,
  Compass,
  Crown,
  FlaskConical,
  Lock,
  Plus,
  Receipt,
  RefreshCw,
  Scale,
  Share2,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  Expense,
  PresencePeer,
  Transfer,
  TripBundle,
  WorkspaceTab,
} from '../types';
import {
  getSavedMemberId,
  loadTripBundle,
  rememberTripId,
  saveMemberId,
  subscribeToTripRealtime,
  updateTripSettings,
} from '../lib/api';
import {
  computeTripAnalytics,
  formatMoney,
  formatShortDate,
} from '../lib/math';
import { formatDurationMinutes } from '../lib/cities';
import { RouteTab } from './RouteTab';
import { CloseTripModal, InviteModal, UpiPayModal } from './Modals';
import { Avatar, Badge, BrandMark, Button, cn } from './ui';

// Tab-level code splitting: keeps heavy charting (Recharts) & secondary tabs out of initial load
const ExpensesTab = lazy(() =>
  import('./ExpensesTab').then((m) => ({ default: m.ExpensesTab }))
);
const ExpenseDrawer = lazy(() =>
  import('./ExpenseDrawer').then((m) => ({ default: m.ExpenseDrawer }))
);
const BalancesTab = lazy(() =>
  import('./BalancesTab').then((m) => ({ default: m.BalancesTab }))
);
const AnalysisTab = lazy(() =>
  import('./AnalysisTab').then((m) => ({ default: m.AnalysisTab }))
);
const GroupTab = lazy(() =>
  import('./GroupTab').then((m) => ({ default: m.GroupTab }))
);

function TabFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-2xl border border-sandstone bg-white p-10 text-center text-xs text-stonewarm shadow-card"
    >
      Loading section…
    </div>
  );
}

interface TripWorkspaceProps {
  tripId: string;
  onGoHome: () => void;
  onNavigateTrip: (tripId: string) => void;
  onOpenJudgeLab: () => void;
  onToast: (tone: 'success' | 'error' | 'info', msg: string) => void;
}

export const TripWorkspace: React.FC<TripWorkspaceProps> = ({
  tripId,
  onGoHome,
  onNavigateTrip,
  onOpenJudgeLab,
  onToast,
}) => {
  const [bundle, setBundle] = useState<TripBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const [tab, setTab] = useState<WorkspaceTab>('route');
  const initializedTabForIdRef = useRef<string | null>(null);
  const [activeMemberId, setActiveMemberId] = useState<string | null>(null);
  const [memberMenuOpen, setMemberMenuOpen] = useState(false);

  const [syncStatus, setSyncStatus] = useState<'connecting' | 'live' | 'offline'>('connecting');
  const [peers, setPeers] = useState<PresencePeer[]>([]);
  const presenceUpdaterRef = useRef<((p: PresencePeer) => Promise<void>) | null>(null);

  // Drawers & Modals
  const [expenseDrawerOpen, setExpenseDrawerOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [expenseDefaultStop, setExpenseDefaultStop] = useState<string | null>(null);
  const [expenseDefaultFixed, setExpenseDefaultFixed] = useState(false);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [upiTransfer, setUpiTransfer] = useState<Transfer | null>(null);

  const fetchBundle = useCallback(
    async (silent = false) => {
      if (!silent) setRefreshing(true);
      try {
        const data = await loadTripBundle(tripId);
        if (!data) {
          setNotFound(true);
          setBundle(null);
          return;
        }
        setNotFound(false);
        setBundle(data);
        rememberTripId(data.trip.id);

        setActiveMemberId((prev) => {
          if (prev && data.members.some((m) => m.id === prev)) return prev;
          const saved = getSavedMemberId(data.trip.id);
          if (saved && data.members.some((m) => m.id === saved)) return saved;
          const admin = data.members.find((m) => m.role === 'admin') ?? data.members[0];
          if (admin) {
            saveMemberId(data.trip.id, admin.id);
            return admin.id;
          }
          return null;
        });

        if (initializedTabForIdRef.current !== data.trip.id) {
          initializedTabForIdRef.current = data.trip.id;
          setTab(data.trip.status === 'closed' ? 'analysis' : 'route');
        }
      } catch (err) {
        if (!silent) {
          onToast('error', err instanceof Error ? err.message : 'Failed to load trip.');
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [tripId, onToast]
  );

  useEffect(() => {
    setLoading(true);
    void fetchBundle(false);
  }, [fetchBundle]);

  const currentMember = useMemo(
    () => bundle?.members.find((m) => m.id === activeMemberId) ?? bundle?.members[0] ?? null,
    [bundle?.members, activeMemberId]
  );

  const latestTabRef = useRef(tab);
  latestTabRef.current = tab;
  const latestMemberRef = useRef(currentMember);
  latestMemberRef.current = currentMember;
  const fetchBundleRef = useRef(fetchBundle);
  fetchBundleRef.current = fetchBundle;

  // Live Supabase Realtime + Presence Subscription (re-subscribes only when trip or member changes)
  useEffect(() => {
    const activeTripId = bundle?.trip.id;
    const member = latestMemberRef.current;
    if (!activeTripId) return;
    const me: PresencePeer | null = member
      ? {
          memberId: member.id,
          name: member.name,
          color: member.avatar_color,
          role: member.role,
          tab: latestTabRef.current,
          onlineAt: new Date().toISOString(),
        }
      : null;

    const sub = subscribeToTripRealtime(activeTripId, me, {
      onDataChange: () => {
        void fetchBundleRef.current(true);
      },
      onPresenceChange: setPeers,
      onStatusChange: setSyncStatus,
    });
    presenceUpdaterRef.current = sub.updatePresence;

    return () => {
      presenceUpdaterRef.current = null;
      sub.unsubscribe();
    };
  }, [bundle?.trip.id, currentMember?.id]);

  // Update presence when switching tabs
  useEffect(() => {
    if (!currentMember || !presenceUpdaterRef.current) return;
    void presenceUpdaterRef.current({
      memberId: currentMember.id,
      name: currentMember.name,
      color: currentMember.avatar_color,
      role: currentMember.role,
      tab,
      onlineAt: new Date().toISOString(),
    });
  }, [tab, currentMember]);

  const analytics = useMemo(() => {
    if (!bundle) return null;
    return computeTripAnalytics(
      bundle.trip,
      bundle.members,
      bundle.stops,
      bundle.expenses,
      bundle.settlements
    );
  }, [bundle]);

  const handleSwitchMember = (memberId: string) => {
    setActiveMemberId(memberId);
    setMemberMenuOpen(false);
    if (bundle) {
      saveMemberId(bundle.trip.id, memberId);
      const target = bundle.members.find((m) => m.id === memberId);
      if (target) {
        onToast(
          'info',
          `Now viewing as ${target.name} (${target.role === 'admin' ? 'Trip Admin' : 'Member'}).`
        );
      }
    }
  };

  const handleCloseTrip = async () => {
    if (!bundle) return;
    await updateTripSettings(
      bundle.trip.id,
      { status: 'closed', closed_at: new Date().toISOString() },
      currentMember?.name ?? 'Admin',
      'closed the trip and generated final settlement report'
    );
    onToast('success', 'Trip closed! Showing your final cost analysis & minimized settlement plan.');
    await fetchBundle(true);
    setTab('analysis');
  };

  const handleReopenTrip = async () => {
    if (!bundle) return;
    await updateTripSettings(
      bundle.trip.id,
      { status: 'active', closed_at: null },
      currentMember?.name ?? 'Admin',
      'reopened the trip'
    );
    onToast('success', 'Trip reopened — route & expense editing unlocked.');
    await fetchBundle(true);
  };

  const openAddExpense = (opts?: { stopId?: string | null; isFixed?: boolean }) => {
    if (bundle?.trip.status === 'closed') {
      onToast('info', 'This trip is closed. Reopen it to add expenses.');
      return;
    }
    setEditingExpense(null);
    setExpenseDefaultStop(opts?.stopId ?? null);
    setExpenseDefaultFixed(Boolean(opts?.isFixed));
    setExpenseDrawerOpen(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-alabaster p-4 sm:p-8">
        <div className="mx-auto max-w-6xl space-y-6 animate-pulse">
          <div className="h-12 w-full rounded-2xl bg-white border border-sandstone" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 rounded-2xl bg-white border border-sandstone" />
            ))}
          </div>
          <div className="h-96 rounded-2xl bg-white border border-sandstone" />
        </div>
      </div>
    );
  }

  if (notFound || !bundle || !analytics) {
    return (
      <div className="min-h-screen topo-bg flex items-center justify-center p-4">
        <div className="max-w-sm w-full rounded-3xl border border-sandstone bg-white p-8 text-center shadow-elevated space-y-4">
          <BrandMark size={40} className="mx-auto" />
          <h1 className="font-display text-xl font-semibold text-ink">Trip not found</h1>
          <p className="text-xs text-stonewarm">
            This trip may have been deleted or reset. Return home to open a demo trip or create a new one.
          </p>
          <Button onClick={onGoHome} className="w-full">
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </Button>
        </div>
      </div>
    );
  }

  const { trip, members, stops, expenses, settlements, checklist, activity } = bundle;
  const isClosed = trip.status === 'closed';
  const isAdmin = currentMember?.role === 'admin';
  const myBalance = analytics.balances.find((b) => b.memberId === currentMember?.id);

  const tabs: Array<{ id: WorkspaceTab; label: string; short: string; icon: React.ReactNode; count?: number }> = [
    { id: 'route', label: 'Route & Map', short: 'Route', icon: <Compass className="w-4 h-4" />, count: stops.length },
    { id: 'expenses', label: 'Expenses', short: 'Expenses', icon: <Receipt className="w-4 h-4" />, count: expenses.length },
    { id: 'balances', label: 'Balances & Settle', short: 'Settle', icon: <Scale className="w-4 h-4" />, count: analytics.remainingSettlementPlan.length },
    { id: 'analysis', label: 'Analysis Report', short: 'Report', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'group', label: 'Group & Activity', short: 'Group', icon: <Users className="w-4 h-4" />, count: members.length },
  ];

  const budgetPct = analytics.budgetUsedPercent;

  return (
    <div className="min-h-screen flex flex-col bg-alabaster pb-24 sm:pb-10">
      {/* Sticky Top Header */}
      <header className="no-print sticky top-0 z-30 border-b border-sandstone bg-white/95 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Back + Brand + Trip Title */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={onGoHome}
              className="p-1.5 rounded-xl text-stonewarm hover:bg-linen hover:text-ink transition-colors shrink-0"
              title="Back to all trips"
              aria-label="Back to home"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onGoHome}
              className="hidden sm:inline-flex shrink-0"
              aria-label="TripSplit Home"
            >
              <BrandMark size={30} />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-display text-base sm:text-lg font-semibold text-ink truncate">
                  {trip.name}
                </h1>
                <Badge tone={isClosed ? 'neutral' : 'teal'} className="hidden xs:inline-flex shrink-0">
                  {isClosed ? 'Closed' : 'Active'}
                </Badge>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-stonewarm truncate">
                <span>
                  {formatShortDate(trip.start_date)} – {formatShortDate(trip.end_date)}
                </span>
                <span className="hidden sm:inline">·</span>
                <span className="hidden sm:inline font-mono">{trip.join_code}</span>
                <span>·</span>
                <span
                  className={cn(
                    'inline-flex items-center gap-1 font-medium',
                    syncStatus === 'live'
                      ? 'text-tealdeep-600'
                      : syncStatus === 'offline'
                        ? 'text-rose-600'
                        : 'text-stonewarm'
                  )}
                >
                  {syncStatus === 'offline' ? (
                    <WifiOff className="w-2.5 h-2.5" />
                  ) : (
                    <Wifi className="w-2.5 h-2.5" />
                  )}
                  {syncStatus === 'live'
                    ? peers.length > 1
                      ? `Live · ${peers.length} online`
                      : 'Live sync'
                    : syncStatus === 'connecting'
                      ? 'Connecting'
                      : 'Refresh sync'}
                </span>
              </div>
            </div>
          </div>

          {/* Right Controls: Presence Avatars + Invite + Member Switcher */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Realtime presence stack */}
            {peers.length > 0 && (
              <div className="hidden lg:flex items-center -space-x-1.5 mr-1" title="Currently viewing this trip">
                {peers.slice(0, 4).map((p) => (
                  <Avatar key={p.memberId} name={p.name} color={p.color} size="xs" ring />
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => void fetchBundle(false)}
              className="p-2 rounded-xl text-stonewarm hover:bg-linen hover:text-ink transition-colors hidden sm:inline-flex"
              title="Refresh trip data"
              aria-label="Refresh"
            >
              <RefreshCw className={cn('w-3.5 h-3.5', refreshing && 'animate-spin')} />
            </button>

            <button
              type="button"
              onClick={onOpenJudgeLab}
              className="p-2 rounded-xl text-tealdeep-700 hover:bg-tealdeep-50 transition-colors hidden md:inline-flex"
              title="9/9 Edge-Case Verification Checklist"
              aria-label="Edge cases"
            >
              <FlaskConical className="w-4 h-4" />
            </button>

            <Button size="sm" variant="secondary" onClick={() => setInviteOpen(true)}>
              <Share2 className="w-3.5 h-3.5 text-terra-600" />
              <span className="hidden sm:inline">Invite</span>
            </Button>

            {/* Member Identity Switcher (enables 1-click Admin vs Member view switching!) */}
            {currentMember && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMemberMenuOpen((o) => !o)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sandstone bg-alabaster hover:bg-linen pl-1.5 pr-2 py-1 text-xs font-medium text-ink transition-colors"
                  title="Switch active member / role"
                >
                  <Avatar name={currentMember.name} color={currentMember.avatar_color} size="xs" />
                  <span className="hidden md:inline max-w-[85px] truncate font-semibold">
                    {currentMember.name.split(' ')[0]}
                  </span>
                  {isAdmin && <Crown className="w-3 h-3 text-terra-600 hidden sm:inline" />}
                  <ChevronDown className="w-3 h-3 text-stonewarm" />
                </button>

                {memberMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setMemberMenuOpen(false)}
                    />
                    <div className="absolute right-0 top-full mt-1.5 z-40 w-60 rounded-2xl border border-sandstone bg-white p-1.5 shadow-elevated animate-slide-up">
                      <div className="px-2.5 py-1.5 border-b border-sandstone/70 mb-1">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-stonewarm">
                          Viewing Trip As
                        </div>
                        <div className="text-[11px] text-slatewarm">
                          Switch identity to test Admin vs Member rules
                        </div>
                      </div>
                      {members.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handleSwitchMember(m.id)}
                          className={cn(
                            'w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs text-left transition-colors',
                            m.id === currentMember.id
                              ? 'bg-terra-50 text-terra-800 font-semibold'
                              : 'hover:bg-alabaster text-ink'
                          )}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Avatar name={m.name} color={m.avatar_color} size="xs" />
                            <div className="min-w-0">
                              <div className="truncate">{m.name}</div>
                              <div className="text-[10px] text-stonewarm capitalize">
                                {m.role === 'admin' ? 'Trip Admin' : 'Member'}
                                {m.left_at ? ' · Left' : ''}
                              </div>
                            </div>
                          </div>
                          {m.id === currentMember.id && (
                            <span className="text-terra-600 font-bold text-[11px]">✓</span>
                          )}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {!isClosed && (
              <Button size="sm" onClick={() => openAddExpense()} className="hidden sm:inline-flex">
                <Plus className="w-3.5 h-3.5" />
                Expense
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-6xl w-full px-3 sm:px-6 pt-5 space-y-5 flex-1 focus:outline-none"
      >
        {/* KPI Summary Strip */}
        <section
          aria-label="Trip summary metrics"
          className="no-print grid grid-cols-2 lg:grid-cols-4 gap-3"
        >
          <button
            type="button"
            onClick={() => setTab('expenses')}
            className="text-left rounded-2xl border border-sandstone bg-white px-4 py-3 shadow-card hover:border-sanddark transition-colors"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider text-stonewarm">
              Total Trip Spend
            </div>
            <div className="mt-0.5 font-mono text-lg sm:text-xl font-bold tabular-nums text-ink">
              {formatMoney(analytics.totalCents, trip.currency)}
            </div>
            <div className="text-[11px] text-stonewarm font-mono tabular-nums truncate">
              {expenses.length} bill{expenses.length === 1 ? '' : 's'} · Fixed{' '}
              {formatMoney(analytics.fixedCents, trip.currency, { compact: true })}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTab('balances')}
            className="text-left rounded-2xl border border-sandstone bg-white px-4 py-3 shadow-card hover:border-sanddark transition-colors"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider text-stonewarm truncate">
              {currentMember ? `${currentMember.name.split(' ')[0]}’s Net Balance` : 'Pending Transfers'}
            </div>
            {myBalance ? (
              <>
                <div
                  className={cn(
                    'mt-0.5 font-mono text-lg sm:text-xl font-bold tabular-nums',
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
            onClick={() => setTab('route')}
            className="text-left rounded-2xl border border-sandstone bg-white px-4 py-3 shadow-card hover:border-sanddark transition-colors"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider text-stonewarm">
              Route Journey
            </div>
            <div className="mt-0.5 font-mono text-lg sm:text-xl font-bold tabular-nums text-ink">
              {stops.length} stop{stops.length === 1 ? '' : 's'}
            </div>
            <div className="text-[11px] text-stonewarm truncate">
              {analytics.totalDistanceKm > 0
                ? `${analytics.totalDistanceKm.toLocaleString('en-IN')} km · ~${formatDurationMinutes(analytics.totalTravelMinutes)}`
                : `${trip.origin || 'Origin'} → ${trip.destination || 'Dest'}`}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTab('group')}
            className="text-left rounded-2xl border border-sandstone bg-white px-4 py-3 shadow-card hover:border-sanddark transition-colors"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider text-stonewarm">
              Group Roster
            </div>
            <div className="mt-0.5 font-mono text-lg sm:text-xl font-bold tabular-nums text-ink">
              {members.length} traveler{members.length === 1 ? '' : 's'}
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

        {/* Sleek Group Budget Gauge (shown when trip has budget_cents) */}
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

        {/* Desktop Segmented Tab Bar (WAI-ARIA tablist with arrow-key navigation) */}
        <div className="no-print hidden sm:flex items-center justify-between gap-3 border-b border-sandstone pb-3">
          <div
            role="tablist"
            aria-label="Trip workspace sections"
            className="inline-flex items-center gap-1 rounded-2xl border border-sandstone bg-white p-1 shadow-sm"
            onKeyDown={(e) => {
              const ids = tabs.map((t) => t.id);
              const idx = ids.indexOf(tab);
              let nextIdx = -1;
              if (e.key === 'ArrowRight') nextIdx = (idx + 1) % ids.length;
              else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + ids.length) % ids.length;
              else if (e.key === 'Home') nextIdx = 0;
              else if (e.key === 'End') nextIdx = ids.length - 1;
              if (nextIdx >= 0) {
                e.preventDefault();
                const nextId = ids[nextIdx];
                setTab(nextId);
                document.getElementById(`workspace-tab-${nextId}`)?.focus();
              }
            }}
          >
            {tabs.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  id={`workspace-tab-${t.id}`}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  aria-controls={`workspace-panel-${t.id}`}
                  tabIndex={active ? 0 : -1}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    'inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all',
                    active
                      ? 'bg-ink text-white shadow-sm'
                      : 'text-slatewarm hover:bg-linen hover:text-ink'
                  )}
                >
                  {t.icon}
                  <span>{t.label}</span>
                  {t.count !== undefined && (
                    <span
                      className={cn(
                        'rounded-full px-1.5 py-0.2 text-[10px] font-mono tabular-nums',
                        active ? 'bg-white/20 text-white' : 'bg-linen text-stonewarm'
                      )}
                    >
                      {t.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {isAdmin && !isClosed && (
            <Button size="sm" variant="secondary" onClick={() => setCloseModalOpen(true)}>
              <Lock className="w-3.5 h-3.5 text-terra-600" aria-hidden="true" />
              Close & Settle
            </Button>
          )}
        </div>

        {/* Active Tab View */}
        <div
          id={`workspace-panel-${tab}`}
          role="tabpanel"
          aria-labelledby={`workspace-tab-${tab}`}
          className="animate-fade-in"
        >
          <Suspense fallback={<TabFallback />}>
            {tab === 'route' && (
              <RouteTab
                trip={trip}
                stops={stops}
                members={members}
                expenses={expenses}
                balances={analytics.balances}
                checklist={checklist}
                currentMember={currentMember}
                totalDistanceKm={analytics.totalDistanceKm}
                totalTravelMinutes={analytics.totalTravelMinutes}
                onRefresh={() => fetchBundle(true)}
                onToast={onToast}
                onJumpTab={(next) => setTab(next)}
                onQuickAddExpenseForStop={(sid) => openAddExpense({ stopId: sid })}
              />
            )}

            {tab === 'expenses' && (
              <ExpensesTab
                trip={trip}
                members={members}
                stops={stops}
                expenses={expenses}
                currentMember={currentMember}
                onAddExpense={(opts) => openAddExpense(opts)}
                onEditExpense={(exp) => {
                  setEditingExpense(exp);
                  setExpenseDrawerOpen(true);
                }}
                onRefresh={() => fetchBundle(true)}
                onToast={onToast}
              />
            )}

            {tab === 'balances' && (
              <BalancesTab
                trip={trip}
                members={members}
                stops={stops}
                settlements={settlements}
                analytics={analytics}
                currentMember={currentMember}
                onRefresh={() => fetchBundle(true)}
                onOpenUpiModal={(tx) => setUpiTransfer(tx)}
                onToast={onToast}
              />
            )}

            {tab === 'analysis' && (
              <AnalysisTab
                bundle={bundle}
                analytics={analytics}
                currentMember={currentMember}
                onOpenCloseModal={() => setCloseModalOpen(true)}
                onReopenTrip={handleReopenTrip}
                onOpenUpiModal={(tx) => setUpiTransfer(tx)}
              />
            )}

            {tab === 'group' && (
              <GroupTab
                trip={trip}
                members={members}
                checklist={checklist}
                activity={activity}
                currentMember={currentMember}
                onRefresh={() => fetchBundle(true)}
                onSwitchMember={handleSwitchMember}
                onOpenInvite={() => setInviteOpen(true)}
                onOpenCloseModal={() => setCloseModalOpen(true)}
                onNavigateTrip={onNavigateTrip}
                onToast={onToast}
              />
            )}
          </Suspense>
        </div>
      </main>

      {/* Mobile Floating Quick-Expense Action Button */}
      {!isClosed && (
        <button
          type="button"
          onClick={() => openAddExpense()}
          className="no-print sm:hidden fixed right-4 bottom-20 z-30 flex h-13 w-13 items-center justify-center rounded-full bg-terra-600 text-white shadow-elevated hover:bg-terra-700 active:scale-95 transition-all p-3.5"
          aria-label="Quick add expense"
        >
          <Plus className="w-6 h-6" />
        </button>
      )}

      {/* Mobile Sticky Bottom Navigation */}
      <nav className="no-print sm:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-sandstone bg-white/95 backdrop-blur-md pb-safe">
        <div className="grid grid-cols-5 px-1 pt-1.5">
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  'flex flex-col items-center justify-center gap-0.5 py-1 rounded-xl text-[10px] font-medium transition-colors',
                  active ? 'text-terra-600 font-semibold' : 'text-stonewarm'
                )}
              >
                {t.icon}
                <span>{t.short}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Drawers & Modals */}
      {expenseDrawerOpen && (
        <Suspense fallback={null}>
          <ExpenseDrawer
            open={expenseDrawerOpen}
            onClose={() => {
              setExpenseDrawerOpen(false);
              setEditingExpense(null);
            }}
            trip={trip}
            members={members}
            stops={stops}
            currentMember={currentMember}
            editingExpense={editingExpense}
            defaultStopId={expenseDefaultStop}
            defaultIsFixed={expenseDefaultFixed}
            onSaved={() => fetchBundle(true)}
            onToast={onToast}
          />
        </Suspense>
      )}

      <InviteModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        trip={trip}
        onToast={onToast}
      />

      <UpiPayModal
        open={Boolean(upiTransfer)}
        onClose={() => setUpiTransfer(null)}
        transfer={upiTransfer}
        trip={trip}
        members={members}
        onToast={onToast}
      />

      <CloseTripModal
        open={closeModalOpen}
        onClose={() => setCloseModalOpen(false)}
        trip={trip}
        totalCents={analytics.totalCents}
        transferCount={analytics.remainingSettlementPlan.length}
        onConfirmClose={handleCloseTrip}
      />
    </div>
  );
};

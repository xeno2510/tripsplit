import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Calendar,
  Clock,
  Compass,
  Edit3,
  GripVertical,
  Plus,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react';
import type {
  ChecklistItem,
  Expense,
  Member,
  MemberBalance,
  Stop,
  TravelMode,
  Trip,
} from '../types';
import { TRAVEL_MODE_MAP } from '../lib/constants';
import {
  findCityGuide,
  getFallbackCityGuide,
  searchCities,
} from '../lib/cities';
import { formatDateTime, formatMoney } from '../lib/math';
import {
  ConflictError,
  deleteStop,
  insertStop,
  reorderStops,
  updateLegTravelMode,
  updateStopSafe,
} from '../lib/api';
import { RouteMap } from './RouteMap';
import { LocalGuideDrawer } from './route/LocalGuideDrawer';
import { RouteSidebar } from './route/RouteSidebar';
import { StopEditorDrawer } from './route/StopEditorDrawer';
import { LegConnector } from './route/LegConnector';
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  cn,
} from './ui';
import { useConfirm } from '../hooks/useConfirm';

interface RouteTabProps {
  trip: Trip;
  stops: Stop[];
  members: Member[];
  expenses: Expense[];
  balances: MemberBalance[];
  checklist: ChecklistItem[];
  currentMember: Member | null;
  totalDistanceKm: number;
  totalTravelMinutes: number;
  onRefresh: () => Promise<void>;
  onToast: (tone: 'success' | 'error' | 'info', msg: string) => void;
  onJumpTab: (tab: 'balances' | 'group' | 'expenses') => void;
  onQuickAddExpenseForStop: (stopId: string) => void;
}

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const RouteTab: React.FC<RouteTabProps> = ({
  trip,
  stops,
  expenses,
  balances,
  checklist,
  currentMember,
  totalDistanceKm,
  totalTravelMinutes,
  onRefresh,
  onToast,
  onJumpTab,
  onQuickAddExpenseForStop,
}) => {
  const ordered = useMemo(() => [...stops].sort((a, b) => a.pos - b.pos), [stops]);
  const isClosed = trip.status === 'closed';
  const actorName = currentMember?.name ?? 'Member';

  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);
  const [openModeStopId, setOpenModeStopId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Stop Editor Drawer state (supports Insert at any slot OR Edit existing)
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingStop, setEditingStop] = useState<Stop | null>(null);
  const [insertSlot, setInsertSlot] = useState<{
    prevPos: number | null;
    nextPos: number | null;
    betweenLabel?: string;
  } | null>(null);
  const [formName, setFormName] = useState('');
  const [formMode, setFormMode] = useState<TravelMode>('car');
  const [formArrival, setFormArrival] = useState('');
  const [formDeparture, setFormDeparture] = useState('');
  const [formDuration, setFormDuration] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formLat, setFormLat] = useState<number | null>(null);
  const [formLng, setFormLng] = useState<number | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);

  // Local Guide Drawer state
  const [guideStop, setGuideStop] = useState<Stop | null>(null);

  // Expenses per stop summary
  const spendByStop = useMemo(() => {
    const map = new Map<string, { total: number; count: number }>();
    for (const e of expenses) {
      if (!e.stop_id) continue;
      const cur = map.get(e.stop_id) ?? { total: 0, count: 0 };
      cur.total += e.amount_cents;
      cur.count += 1;
      map.set(e.stop_id, cur);
    }
    return map;
  }, [expenses]);

  const suggestions = useMemo(() => searchCities(formName, 6), [formName]);

  const openInsertDrawer = (
    prevStop: Stop | null,
    nextStop: Stop | null
  ) => {
    if (isClosed) {
      onToast('info', 'Reopen the trip in Group & Settings to edit the route.');
      return;
    }
    setEditingStop(null);
    setConflictMsg(null);
    const label =
      prevStop && nextStop
        ? `between ${prevStop.name} and ${nextStop.name}`
        : nextStop
          ? `before ${nextStop.name}`
          : prevStop
            ? `after ${prevStop.name}`
            : undefined;
    setInsertSlot({
      prevPos: prevStop?.pos ?? null,
      nextPos: nextStop?.pos ?? null,
      betweenLabel: label,
    });
    setFormName('');
    setFormMode(prevStop?.mode_to_next ?? 'car');
    setFormArrival(prevStop?.departure ? toDatetimeLocalValue(prevStop.departure) : trip.start_date ? `${trip.start_date}T10:00` : '');
    setFormDeparture('');
    setFormDuration('1 night');
    setFormNotes('');
    setFormLat(null);
    setFormLng(null);
    setEditorOpen(true);
  };

  const openEditDrawer = (stop: Stop) => {
    setEditingStop(stop);
    setInsertSlot(null);
    setConflictMsg(null);
    setFormName(stop.name);
    setFormMode(stop.mode_to_next);
    setFormArrival(toDatetimeLocalValue(stop.arrival));
    setFormDeparture(toDatetimeLocalValue(stop.departure));
    setFormDuration(stop.duration_label ?? '');
    setFormNotes(stop.notes ?? '');
    setFormLat(stop.lat);
    setFormLng(stop.lng);
    setEditorOpen(true);
  };

  const handleSaveStop = async (e: React.FormEvent, forceOverwrite = false) => {
    e.preventDefault();
    if (!formName.trim()) {
      onToast('error', 'Please enter a stop name.');
      return;
    }
    setSaving(true);
    setConflictMsg(null);
    try {
      const arrivalIso = formArrival ? new Date(formArrival).toISOString() : null;
      const departureIso = formDeparture ? new Date(formDeparture).toISOString() : null;

      if (editingStop) {
        await updateStopSafe({
          stopId: editingStop.id,
          tripId: trip.id,
          name: formName,
          modeToNext: formMode,
          arrival: arrivalIso,
          departure: departureIso,
          durationLabel: formDuration || null,
          notes: formNotes || null,
          lat: formLat,
          lng: formLng,
          expectedVersion: forceOverwrite ? null : editingStop.version ?? 1,
          actorName,
          nameChanged: formName.trim().toLowerCase() !== editingStop.name.trim().toLowerCase(),
        });
        onToast('success', `Updated stop "${formName.trim()}".`);
      } else {
        await insertStop({
          tripId: trip.id,
          name: formName,
          prevPos: insertSlot?.prevPos ?? null,
          nextPos: insertSlot?.nextPos ?? null,
          modeToNext: formMode,
          arrival: arrivalIso,
          departure: departureIso,
          durationLabel: formDuration || null,
          notes: formNotes || null,
          lat: formLat,
          lng: formLng,
          actorName,
          betweenLabel: insertSlot?.betweenLabel,
        });
        onToast('success', `Added "${formName.trim()}" to the shared route.`);
      }
      setEditorOpen(false);
      await onRefresh();
    } catch (err) {
      if (err instanceof ConflictError) {
        setConflictMsg(err.message);
      } else {
        onToast('error', err instanceof Error ? err.message : 'Failed to save stop.');
      }
    } finally {
      setSaving(false);
    }
  };

  const { confirm, confirmDialogProps } = useConfirm();

  const handleDeleteStop = async (stop: Stop) => {
    if (isClosed) return;
    const ok = await confirm({
      title: `Remove ${stop.name}`,
      message: `Remove "${stop.name}" from the route? Linked expenses will remain intact.`,
      confirmLabel: 'Remove stop',
      tone: 'danger',
    });
    if (!ok) return;
    setBusyId(stop.id);
    try {
      await deleteStop(trip.id, stop.id, stop.name, actorName);
      onToast('info', `Removed stop "${stop.name}".`);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to remove stop.');
    } finally {
      setBusyId(null);
    }
  };

  const handleChangeMode = async (fromStop: Stop, toStop: Stop | undefined, mode: TravelMode) => {
    setOpenModeStopId(null);
    if (isClosed || fromStop.mode_to_next === mode) return;
    setBusyId(fromStop.id);
    try {
      await updateLegTravelMode(trip.id, fromStop, toStop, mode, actorName);
      onToast(
        'success',
        `${fromStop.name}${toStop ? ` → ${toStop.name}` : ''} set to ${TRAVEL_MODE_MAP[mode].label}.`
      );
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to update travel mode.');
    } finally {
      setBusyId(null);
    }
  };

  const handleMoveStop = async (index: number, delta: -1 | 1) => {
    if (isClosed) return;
    const target = index + delta;
    if (target < 0 || target >= ordered.length) return;
    const next = [...ordered];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setBusyId(moved.id);
    try {
      await reorderStops(trip.id, next.map((s) => s.id), actorName);
      onToast('success', `Moved "${moved.name}" to stop #${target + 1}.`);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not reorder stops.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDropOnStop = async (targetId: string) => {
    setDragOverId(null);
    if (!draggedId || draggedId === targetId || isClosed) {
      setDraggedId(null);
      return;
    }
    const fromIdx = ordered.findIndex((s) => s.id === draggedId);
    const toIdx = ordered.findIndex((s) => s.id === targetId);
    setDraggedId(null);
    if (fromIdx === -1 || toIdx === -1) return;
    const next = [...ordered];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    try {
      await reorderStops(trip.id, next.map((s) => s.id), actorName);
      onToast('success', `Route reordered: "${moved.name}" is now stop #${toIdx + 1}.`);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to reorder route.');
    }
  };

  const activeGuide = guideStop
    ? findCityGuide(guideStop.name) ?? getFallbackCityGuide(guideStop.name)
    : null;


  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Multi-Stop Interactive Route Timeline */}
      <div className="lg:col-span-7 space-y-4">
        <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-xl font-semibold text-ink tracking-tight">
              Multi-Stop Route
            </h2>
            <p className="text-xs text-stonewarm mt-0.5">
              Drag stops or tap arrows to reorder · click any leg to switch travel mode or insert a detour.
            </p>
          </div>
          {!isClosed && (
            <Button
              size="sm"
              className="shrink-0"
              onClick={() => openInsertDrawer(ordered[ordered.length - 1] ?? null, null)}
            >
              <Plus className="w-3.5 h-3.5" />
              Add Stop
            </Button>
          )}
        </div>

        {ordered.length === 0 ? (
          <EmptyState
            icon={<Compass className="w-6 h-6" />}
            title="No stops planned yet"
            description="Add your origin, intermediate stops, and final destination to map the trip and choose travel modes."
            action={
              !isClosed && (
                <Button onClick={() => openInsertDrawer(null, null)}>
                  <Plus className="w-4 h-4" />
                  Add First Stop
                </Button>
              )
            }
          />
        ) : (
          <div className="space-y-0">
            {ordered.map((stop, idx) => {
              const isOrigin = idx === 0;
              const isDest = idx === ordered.length - 1 && ordered.length > 1;
              const nextStop = ordered[idx + 1];
              const modeMeta = TRAVEL_MODE_MAP[stop.mode_to_next] ?? TRAVEL_MODE_MAP.car;
              const stopSpend = spendByStop.get(stop.id);
              const isSelected = selectedStopId === stop.id;
              const isBusy = busyId === stop.id;
              const hasCuratedGuide = Boolean(findCityGuide(stop.name));

              return (
                <div key={stop.id} className="relative">
                  {/* Stop Card */}
                  <div
                    role="button"
                    tabIndex={0}
                    aria-label={`Focus ${stop.name} on route map`}
                    draggable={!isClosed}
                    onDragStart={() => setDraggedId(stop.id)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (draggedId && draggedId !== stop.id) setDragOverId(stop.id);
                    }}
                    onDragLeave={() => {
                      if (dragOverId === stop.id) setDragOverId(null);
                    }}
                    onDrop={() => void handleDropOnStop(stop.id)}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setDragOverId(null);
                    }}
                    onClick={(e) => {
                      if ((e.target as HTMLElement).closest('button, a, input, select')) return;
                      setSelectedStopId(stop.id);
                    }}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedStopId(stop.id);
                      }
                    }}
                    className={cn(
                      'group relative rounded-2xl border bg-white p-4 shadow-card transition-all duration-150',
                      isSelected ? 'border-terra-500 ring-2 ring-terra-500/15' : 'border-sandstone hover:border-sanddark',
                      dragOverId === stop.id && 'border-dashed border-terra-600 bg-terra-50/40',
                      draggedId === stop.id && 'opacity-50',
                      isBusy && 'opacity-70 pointer-events-none'
                    )}
                  >
                    <div className="flex items-start gap-3">
                      {/* Pin number & drag handle */}
                      <div className="flex flex-col items-center gap-1 pt-0.5 shrink-0">
                        <div
                          className={cn(
                            'flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white shadow-sm',
                            isOrigin
                              ? 'bg-tealdeep-600'
                              : isDest
                                ? 'bg-ink'
                                : 'bg-terra-600'
                          )}
                        >
                          {idx + 1}
                        </div>
                        {!isClosed && (
                          <span
                            className="cursor-grab active:cursor-grabbing text-sanddark group-hover:text-stonewarm transition-colors"
                            title="Drag to reorder"
                          >
                            <GripVertical className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>

                      {/* Stop Body */}
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <h3 className="font-display text-base font-semibold text-ink truncate">
                              {stop.name}
                            </h3>
                            <Badge tone={isOrigin ? 'teal' : isDest ? 'neutral' : 'terra'}>
                              {isOrigin ? 'Origin' : isDest ? 'Destination' : `Stop ${idx + 1}`}
                            </Badge>
                            {stop.duration_label && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slatewarm">
                                <Clock className="w-3 h-3 text-stonewarm" />
                                {stop.duration_label}
                              </span>
                            )}
                          </div>

                          {/* Actions */}
                          <div className="flex items-center gap-1">
                            {!isClosed && (
                              <>
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => void handleMoveStop(idx, -1)}
                                  className="p-1.5 rounded-lg text-stonewarm hover:bg-linen hover:text-ink disabled:opacity-30 transition-colors"
                                  title="Move stop up"
                                  aria-label={`Move ${stop.name} up`}
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === ordered.length - 1}
                                  onClick={() => void handleMoveStop(idx, 1)}
                                  className="p-1.5 rounded-lg text-stonewarm hover:bg-linen hover:text-ink disabled:opacity-30 transition-colors"
                                  title="Move stop down"
                                  aria-label={`Move ${stop.name} down`}
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditDrawer(stop)}
                                  className="p-1.5 rounded-lg text-stonewarm hover:bg-linen hover:text-ink transition-colors"
                                  title="Edit stop"
                                  aria-label={`Edit ${stop.name}`}
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteStop(stop)}
                                  className="p-1.5 rounded-lg text-stonewarm hover:bg-rose-50 hover:text-rose-600 transition-colors"
                                  title="Remove stop"
                                  aria-label={`Remove ${stop.name}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Arrival / Departure */}
                        {(stop.arrival || stop.departure) && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stonewarm">
                            {stop.arrival && (
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                Arr: <strong className="font-medium text-slatewarm">{formatDateTime(stop.arrival)}</strong>
                              </span>
                            )}
                            {stop.departure && (
                              <span className="inline-flex items-center gap-1">
                                <ArrowRight className="w-3 h-3" />
                                Dep: <strong className="font-medium text-slatewarm">{formatDateTime(stop.departure)}</strong>
                              </span>
                            )}
                          </div>
                        )}

                        {stop.notes && (
                          <p className="mt-2 text-xs leading-relaxed text-slatewarm bg-alabaster rounded-xl px-3 py-2 border border-sandstone/70">
                            {stop.notes}
                          </p>
                        )}

                        {/* Stop Footer Pills */}
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setGuideStop(stop)}
                            className="inline-flex items-center gap-1 rounded-lg border border-sandstone bg-alabaster px-2.5 py-1 text-[11px] font-medium text-slatewarm hover:bg-terra-50 hover:text-terra-700 hover:border-terra-200 transition-colors"
                          >
                            <Sparkles className="w-3 h-3 text-terra-600" />
                            {hasCuratedGuide ? 'Local Guide & Food' : 'City Tips'}
                          </button>

                          {stopSpend && stopSpend.total > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-linen px-2.5 py-1 text-[11px] font-medium text-ink font-mono tabular-nums">
                              <Wallet className="w-3 h-3 text-stonewarm" />
                              {formatMoney(stopSpend.total, trip.currency)}
                              <span className="font-sans text-stonewarm">({stopSpend.count})</span>
                            </span>
                          )}

                          {!isClosed && (
                            <button
                              type="button"
                              onClick={() => onQuickAddExpenseForStop(stop.id)}
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-tealdeep-700 hover:bg-tealdeep-50 transition-colors"
                            >
                              <Plus className="w-3 h-3" />
                              Log expense here
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Journey Connector between consecutive stops */}
                  {nextStop && (
                    <LegConnector
                      stop={stop}
                      nextStop={nextStop}
                      modeMeta={modeMeta}
                      isClosed={isClosed}
                      isOpen={openModeStopId === stop.id}
                      onToggleMenu={() =>
                        setOpenModeStopId(openModeStopId === stop.id ? null : stop.id)
                      }
                      onChangeMode={handleChangeMode}
                      onInsertBetween={openInsertDrawer}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Right Column: Live Map + Running Balances Snapshot + Checklist */}
      <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
        <RouteMap
          stops={ordered}
          selectedStopId={selectedStopId}
          onSelectStop={setSelectedStopId}
          totalDistanceKm={totalDistanceKm}
          totalTravelMinutes={totalTravelMinutes}
        />

        <RouteSidebar
          currency={trip.currency}
          balances={balances}
          checklist={checklist}
          onJumpTab={onJumpTab}
          onRefresh={onRefresh}
          onToast={onToast}
        />
      </div>

      <StopEditorDrawer
        open={editorOpen}
        editingStop={editingStop}
        betweenLabel={insertSlot?.betweenLabel}
        conflictMsg={conflictMsg}
        saving={saving}
        formName={formName}
        formMode={formMode}
        formArrival={formArrival}
        formDeparture={formDeparture}
        formDuration={formDuration}
        formNotes={formNotes}
        showSuggestions={showSuggestions}
        suggestions={suggestions}
        onClose={() => setEditorOpen(false)}
        onReloadLatest={async () => {
          await onRefresh();
          setEditorOpen(false);
        }}
        onSave={handleSaveStop}
        onNameChange={(name) => {
          setFormName(name);
          setFormLat(null);
          setFormLng(null);
          setShowSuggestions(true);
        }}
        onPickSuggestion={(c) => {
          setFormName(c.name);
          setFormLat(c.lat);
          setFormLng(c.lng);
          setShowSuggestions(false);
        }}
        onShowSuggestionsChange={setShowSuggestions}
        onModeChange={setFormMode}
        onArrivalChange={setFormArrival}
        onDepartureChange={setFormDeparture}
        onDurationChange={setFormDuration}
        onNotesChange={setFormNotes}
      />

      <LocalGuideDrawer
        stop={guideStop}
        guide={activeGuide}
        isClosed={isClosed}
        onClose={() => setGuideStop(null)}
        onQuickAddExpenseForStop={onQuickAddExpenseForStop}
      />
      <ConfirmDialog {...confirmDialogProps} />
    </div>
  );
};

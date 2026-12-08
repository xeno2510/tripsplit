import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Calendar,
  CheckSquare,
  ChevronDown,
  Clock,
  Compass,
  Edit3,
  GripVertical,
  MapPin,
  Plus,
  Sparkles,
  Square,
  Trash2,
  Utensils,
  Wallet,
  AlertTriangle,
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
import { TRAVEL_MODES, TRAVEL_MODE_MAP } from '../lib/constants';
import {
  findCityGuide,
  formatDurationMinutes,
  getFallbackCityGuide,
  searchCities,
} from '../lib/cities';
import { formatDateTime, formatMoney } from '../lib/math';
import {
  ConflictError,
  deleteStop,
  insertStop,
  reorderStops,
  toggleChecklistItem,
  updateLegTravelMode,
  updateStopSafe,
} from '../lib/api';
import { RouteMap } from './RouteMap';
import {
  Avatar,
  Badge,
  Button,
  Drawer,
  EmptyState,
  TravelModeIcon,
  cn,
} from './ui';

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

  const handleDeleteStop = async (stop: Stop) => {
    if (isClosed) return;
    if (!window.confirm(`Remove "${stop.name}" from the route? Linked expenses will remain intact.`)) {
      return;
    }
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

  const doneChecklist = checklist.filter((c) => c.is_done).length;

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
                    onClick={() => setSelectedStopId(stop.id)}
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
                          <div
                            className="flex items-center gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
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
                        <div
                          className="mt-2.5 flex flex-wrap items-center gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >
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
                    <div className="relative pl-7 py-2.5 flex flex-wrap items-center gap-2">
                      {/* Vertical dashed line aligned with circle */}
                      <div
                        className="absolute left-[1.95rem] top-0 bottom-0 w-0.5"
                        style={{
                          borderLeft: `2.5px dashed ${modeMeta.color}`,
                          opacity: 0.65,
                        }}
                      />

                      {/* Travel mode dropdown pill */}
                      <div className="relative ml-4">
                        <button
                          type="button"
                          disabled={isClosed}
                          onClick={() =>
                            setOpenModeStopId(openModeStopId === stop.id ? null : stop.id)
                          }
                          style={{
                            backgroundColor: modeMeta.bg,
                            color: modeMeta.color,
                            borderColor: `${modeMeta.color}40`,
                          }}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all',
                            !isClosed && 'hover:shadow-sm cursor-pointer'
                          )}
                        >
                          <TravelModeIcon mode={stop.mode_to_next} className="w-3.5 h-3.5" />
                          <span>{modeMeta.label}</span>
                          {stop.distance_to_next_km && (
                            <span className="opacity-75 font-mono text-[11px] tabular-nums">
                              · {stop.distance_to_next_km} km
                            </span>
                          )}
                          {stop.travel_minutes_to_next && (
                            <span className="opacity-75 text-[11px]">
                              · ~{formatDurationMinutes(stop.travel_minutes_to_next)}
                            </span>
                          )}
                          {!isClosed && <ChevronDown className="w-3 h-3 opacity-70" />}
                        </button>

                        {openModeStopId === stop.id && !isClosed && (
                          <div className="absolute left-0 top-full mt-1.5 z-30 w-52 rounded-xl border border-sandstone bg-white p-1.5 shadow-elevated animate-slide-up">
                            <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-stonewarm">
                              Mode to {nextStop.name}
                            </div>
                            {TRAVEL_MODES.map((m) => (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => void handleChangeMode(stop, nextStop, m.id)}
                                className={cn(
                                  'w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors text-left',
                                  stop.mode_to_next === m.id
                                    ? 'bg-linen text-ink font-semibold'
                                    : 'text-slatewarm hover:bg-alabaster hover:text-ink'
                                )}
                              >
                                <span
                                  className="flex h-5 w-5 items-center justify-center rounded-md"
                                  style={{ backgroundColor: m.bg, color: m.color }}
                                >
                                  <TravelModeIcon mode={m.id} className="w-3 h-3" />
                                </span>
                                <span className="flex-1">{m.label}</span>
                                {stop.mode_to_next === m.id && (
                                  <span className="text-[10px] text-terra-600 font-bold">✓</span>
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Inline Insert Intermediate Stop Button! */}
                      {!isClosed && (
                        <button
                          type="button"
                          onClick={() => openInsertDrawer(stop, nextStop)}
                          className="inline-flex items-center gap-1 rounded-full border border-dashed border-sanddark bg-white/80 px-2.5 py-1 text-[11px] font-medium text-stonewarm hover:border-terra-400 hover:bg-terra-50 hover:text-terra-700 transition-colors"
                        >
                          <Plus className="w-3 h-3" />
                          Insert stop
                        </button>
                      )}
                    </div>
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

        {/* Compact Live Running Balances */}
        <div className="rounded-2xl border border-sandstone bg-white p-4 shadow-card">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-semibold text-ink">Live Running Balances</h3>
              <p className="text-[11px] text-stonewarm">Net owed/owing after recorded payments</p>
            </div>
            <button
              type="button"
              onClick={() => onJumpTab('balances')}
              className="text-xs font-semibold text-terra-600 hover:text-terra-700 inline-flex items-center gap-0.5"
            >
              Settle <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="space-y-2.5">
            {balances.map((b) => {
              const net = b.remainingNetCents;
              const isPos = net > 0;
              const isNeg = net < 0;
              return (
                <div
                  key={b.memberId}
                  className="flex items-center justify-between gap-3 rounded-xl bg-alabaster/80 px-3 py-2 border border-sandstone/60"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={b.name} color={b.avatarColor} size="sm" dimmed={Boolean(b.leftAt)} />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-ink truncate flex items-center gap-1.5">
                        <span>{b.name}</span>
                        {b.leftAt && <Badge tone="rose" className="text-[9px] px-1.5 py-0">Left</Badge>}
                      </div>
                      <div className="text-[10px] text-stonewarm font-mono tabular-nums">
                        Paid {formatMoney(b.paidCents, trip.currency)} · Share {formatMoney(b.consumedCents, trip.currency)}
                      </div>
                    </div>
                  </div>
                  <div
                    className={cn(
                      'text-xs font-bold font-mono tabular-nums shrink-0',
                      isPos && 'text-tealdeep-600',
                      isNeg && 'text-rose-600',
                      !isPos && !isNeg && 'text-stonewarm'
                    )}
                  >
                    {net === 0 ? 'Settled' : formatMoney(net, trip.currency, { signed: true })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Compact Shared Checklist Preview */}
        {checklist.length > 0 && (
          <div className="rounded-2xl border border-sandstone bg-white p-4 shadow-card">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div>
                <h3 className="text-sm font-semibold text-ink">Shared Trip Checklist</h3>
                <p className="text-[11px] text-stonewarm">
                  {doneChecklist} of {checklist.length} ready · live synced
                </p>
              </div>
              <button
                type="button"
                onClick={() => onJumpTab('group')}
                className="text-xs font-semibold text-terra-600 hover:text-terra-700"
              >
                Manage
              </button>
            </div>
            <div className="h-1.5 w-full rounded-full bg-linen overflow-hidden mb-3">
              <div
                className="h-full bg-tealdeep-600 rounded-full transition-all duration-300"
                style={{
                  width: `${checklist.length > 0 ? Math.round((doneChecklist / checklist.length) * 100) : 0}%`,
                }}
              />
            </div>
            <div className="space-y-1.5">
              {checklist.slice(0, 4).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={async () => {
                    try {
                      await toggleChecklistItem(item.id, !item.is_done);
                      await onRefresh();
                    } catch (err) {
                      onToast('error', err instanceof Error ? err.message : 'Update failed');
                    }
                  }}
                  className="w-full flex items-center gap-2 text-left rounded-lg px-2 py-1.5 text-xs hover:bg-alabaster transition-colors"
                >
                  {item.is_done ? (
                    <CheckSquare className="w-4 h-4 text-tealdeep-600 shrink-0" />
                  ) : (
                    <Square className="w-4 h-4 text-sanddark shrink-0" />
                  )}
                  <span className={cn('flex-1 truncate', item.is_done && 'line-through text-stonewarm')}>
                    {item.title}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Stop Drawer */}
      <Drawer
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingStop ? `Edit Stop · ${editingStop.name}` : 'Add Route Stop'}
        subtitle={
          editingStop
            ? `Version v${editingStop.version ?? 1} · protected against concurrent overwrites`
            : insertSlot?.betweenLabel
              ? `Inserting ${insertSlot.betweenLabel}`
              : 'Synced immediately with every trip member'
        }
      >
        <form onSubmit={(e) => void handleSaveStop(e)} className="space-y-4">
          {conflictMsg && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 space-y-2">
              <div className="flex items-start gap-2 font-semibold">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>Simultaneous Edit Detected</span>
              </div>
              <p>{conflictMsg}</p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="xs"
                  variant="secondary"
                  onClick={async () => {
                    await onRefresh();
                    setEditorOpen(false);
                  }}
                >
                  Reload Latest
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="primary"
                  onClick={(e) => void handleSaveStop(e, true)}
                >
                  Overwrite with Mine
                </Button>
              </div>
            </div>
          )}

          {/* City Name with instant autocomplete */}
          <div className="relative">
            <label className="block text-xs font-semibold text-ink mb-1">
              Stop / City Name *
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-stonewarm absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={formName}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                onChange={(e) => {
                  setFormName(e.target.value);
                  setFormLat(null);
                  setFormLng(null);
                  setShowSuggestions(true);
                }}
                placeholder="e.g., Ajmer, Jodhpur, Rishikesh, Pondicherry..."
                className="w-full rounded-xl border border-sandstone bg-alabaster pl-9 pr-3 py-2.5 text-sm text-ink placeholder:text-stonewarm/70 focus:border-terra-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-terra-500/20"
              />
            </div>
            {showSuggestions && suggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1 z-20 rounded-xl border border-sandstone bg-white shadow-elevated overflow-hidden">
                {suggestions.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onMouseDown={() => {
                      setFormName(c.name);
                      setFormLat(c.lat);
                      setFormLng(c.lng);
                      setShowSuggestions(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-left text-xs hover:bg-terra-50 transition-colors"
                  >
                    <span className="font-semibold text-ink">{c.name}</span>
                    <span className="text-stonewarm text-[11px]">{c.region}</span>
                  </button>
                ))}
              </div>
            )}
            <p className="mt-1 text-[11px] text-stonewarm">
              Auto-geocodes 40+ built-in destinations plus any custom town via OpenStreetMap.
            </p>
          </div>

          {/* Travel Mode to Next Stop */}
          <div>
            <label className="block text-xs font-semibold text-ink mb-1.5">
              Travel Mode to Next Stop
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {TRAVEL_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setFormMode(m.id)}
                  className={cn(
                    'flex items-center gap-2 rounded-xl border px-2.5 py-2 text-xs font-medium transition-all text-left',
                    formMode === m.id
                      ? 'border-terra-500 bg-terra-50 text-terra-800 shadow-sm'
                      : 'border-sandstone bg-white text-slatewarm hover:bg-alabaster'
                  )}
                >
                  <TravelModeIcon mode={m.id} className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{m.shortLabel}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                Planned Arrival
              </label>
              <input
                type="datetime-local"
                value={formArrival}
                onChange={(e) => setFormArrival(e.target.value)}
                className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs text-ink focus:border-terra-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                Planned Departure
              </label>
              <input
                type="datetime-local"
                value={formDeparture}
                onChange={(e) => setFormDeparture(e.target.value)}
                className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs text-ink focus:border-terra-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink mb-1">
              Duration of Stay
            </label>
            <input
              type="text"
              value={formDuration}
              onChange={(e) => setFormDuration(e.target.value)}
              placeholder="e.g., 2 nights, 4 hrs stopover, Day trip"
              className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-sm text-ink focus:border-terra-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink mb-1">
              Shared Notes (trains, hotels, landmarks)
            </label>
            <textarea
              rows={3}
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              placeholder="e.g., Visit Amer Fort before 9 AM, hotel booking #RAJ892..."
              className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-sm text-ink focus:border-terra-500 focus:bg-white focus:outline-none resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-sandstone">
            <Button type="button" variant="secondary" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : editingStop ? 'Save Changes' : 'Add to Route'}
            </Button>
          </div>
        </form>
      </Drawer>

      {/* Local Travel Guide Slide-Over Drawer (Extra Feature!) */}
      <Drawer
        open={Boolean(guideStop)}
        onClose={() => setGuideStop(null)}
        title={guideStop ? `${guideStop.name} · Local Guide` : ''}
        subtitle={activeGuide?.region}
      >
        {activeGuide && guideStop && (
          <div className="space-y-5">
            <div className="rounded-2xl bg-gradient-to-br from-terra-50 to-linen border border-terra-200/70 p-4">
              <p className="font-display text-base text-ink italic leading-relaxed">
                “{activeGuide.tagline}”
              </p>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                <Badge tone="terra">Est. {activeGuide.dailyBudgetINR} / day</Badge>
                <Badge tone="teal">Best: {activeGuide.bestTime}</Badge>
              </div>
            </div>

            <div>
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stonewarm mb-2.5">
                <BookOpen className="w-3.5 h-3.5 text-terra-600" />
                Places to Visit
              </h4>
              <ul className="space-y-2">
                {activeGuide.mustVisit.map((place) => (
                  <li
                    key={place}
                    className="flex items-start gap-2.5 rounded-xl border border-sandstone bg-alabaster/70 px-3 py-2 text-sm text-ink"
                  >
                    <MapPin className="w-4 h-4 text-terra-600 shrink-0 mt-0.5" />
                    <span>{place}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stonewarm mb-2.5">
                <Utensils className="w-3.5 h-3.5 text-tealdeep-600" />
                Local Food Highlights
              </h4>
              <ul className="space-y-2">
                {activeGuide.localFood.map((dish) => (
                  <li
                    key={dish}
                    className="flex items-start gap-2.5 rounded-xl border border-sandstone bg-white px-3 py-2 text-sm text-ink"
                  >
                    <span className="h-2 w-2 rounded-full bg-tealdeep-600 mt-1.5 shrink-0" />
                    <span>{dish}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-950 leading-relaxed">
              <strong className="font-semibold block mb-0.5">Group Travel Tip</strong>
              {activeGuide.proTip}
            </div>

            {!isClosed && (
              <Button
                className="w-full"
                onClick={() => {
                  const id = guideStop.id;
                  setGuideStop(null);
                  onQuickAddExpenseForStop(id);
                }}
              >
                <Plus className="w-4 h-4" />
                Log an Expense in {guideStop.name}
              </Button>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
};

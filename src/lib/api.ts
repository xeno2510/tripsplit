import { supabase } from './supabase';
import { estimateLegMetrics, geocodePlaceGraceful } from './cities';
import { generateJoinCode, pickAvatarColor } from './constants';
import { isEarlyLeaver, isLateJoiner } from './math';
import type {
  ActivityLog,
  ChecklistCategory,
  ChecklistItem,
  Expense,
  ExpenseCategory,
  ExpenseSplit,
  Member,
  MemberRole,
  PaymentMethod,
  PresencePeer,
  SettlementPayment,
  SplitDraftInput,
  SplitType,
  Stop,
  TravelMode,
  Trip,
  TripBundle,
  TripSummaryCard,
} from '../types';

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

function handleSupabaseError(err: { message?: string; code?: string } | null): never {
  const msg = err?.message || 'Unexpected database error. Please try again.';
  if (msg.includes('CONFLICT_VERSION')) {
    throw new ConflictError(msg.replace(/^CONFLICT_VERSION:\s*/i, ''));
  }
  const clean = msg.replace(/^[A-Z_]+:\s*/, '');
  throw new Error(clean);
}

// Local storage helpers for active member identity per trip
const MEMBER_KEY_PREFIX = 'tripsplit_member_';
const RECENT_TRIPS_KEY = 'tripsplit_recent_trips';

export function getSavedMemberId(tripId: string): string | null {
  try {
    return localStorage.getItem(`${MEMBER_KEY_PREFIX}${tripId}`);
  } catch {
    return null;
  }
}

export function saveMemberId(tripId: string, memberId: string): void {
  try {
    localStorage.setItem(`${MEMBER_KEY_PREFIX}${tripId}`, memberId);
  } catch {
    // ignore storage quota errors
  }
}

export function rememberTripId(tripId: string): void {
  try {
    const raw = localStorage.getItem(RECENT_TRIPS_KEY);
    const list: string[] = raw ? JSON.parse(raw) : [];
    const next = [tripId, ...list.filter((id) => id !== tripId)].slice(0, 12);
    localStorage.setItem(RECENT_TRIPS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function getRememberedTripIds(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_TRIPS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

async function logActivity(
  tripId: string,
  actorName: string,
  actionType: string,
  summary: string,
  meta: Record<string, unknown> = {}
): Promise<void> {
  await supabase.from('activity_logs').insert({
    trip_id: tripId,
    actor_name: actorName.trim() || 'Member',
    action_type: actionType,
    summary,
    meta,
  });
}

// Fetch landing page trips (demo trips + recent user trips)
export async function listFeaturedTrips(): Promise<TripSummaryCard[]> {
  const { data: trips, error } = await supabase
    .from('trips')
    .select('*')
    .order('is_demo', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(12);

  if (error) handleSupabaseError(error);
  if (!trips || trips.length === 0) return [];

  const ids = trips.map((t) => t.id);

  const [membersRes, stopsRes, expensesRes] = await Promise.all([
    supabase.from('members').select('id, trip_id, joined_at, left_at').in('trip_id', ids),
    supabase.from('stops').select('id, trip_id, name, pos').in('trip_id', ids).order('pos', { ascending: true }),
    supabase.from('expenses').select('id, trip_id, amount_cents').in('trip_id', ids),
  ]);

  const members = (membersRes.data ?? []) as Pick<Member, 'id' | 'trip_id' | 'joined_at' | 'left_at'>[];
  const stops = (stopsRes.data ?? []) as Pick<Stop, 'id' | 'trip_id' | 'name' | 'pos'>[];
  const expenses = (expensesRes.data ?? []) as Pick<Expense, 'id' | 'trip_id' | 'amount_cents'>[];

  return (trips as Trip[]).map((trip) => {
    const tm = members.filter((m) => m.trip_id === trip.id);
    const ts = stops.filter((s) => s.trip_id === trip.id);
    const te = expenses.filter((e) => e.trip_id === trip.id);
    return {
      trip,
      memberCount: tm.length,
      stopCount: ts.length,
      expenseCount: te.length,
      totalCents: te.reduce((acc, e) => acc + Number(e.amount_cents || 0), 0),
      stopNames: ts.map((s) => s.name),
      lateJoinerCount: tm.filter((m) => isLateJoiner(m as Member, trip.start_date)).length,
      earlyLeaverCount: tm.filter((m) => isEarlyLeaver(m as Member, trip.end_date)).length,
    };
  });
}

export async function findTripByCode(code: string): Promise<Trip | null> {
  const clean = code.trim().toUpperCase().replace(/\s+/g, '');
  if (!clean) return null;
  const { data, error } = await supabase
    .from('trips')
    .select('*')
    .ilike('join_code', clean)
    .maybeSingle();

  if (error) handleSupabaseError(error);
  return (data as Trip) ?? null;
}

export async function loadTripBundle(tripId: string): Promise<TripBundle | null> {
  const { data: trip, error: tripErr } = await supabase
    .from('trips')
    .select('*')
    .eq('id', tripId)
    .maybeSingle();

  if (tripErr) handleSupabaseError(tripErr);
  if (!trip) return null;

  const [membersRes, stopsRes, expensesRes, settlementsRes, checklistRes, activityRes] =
    await Promise.all([
      supabase.from('members').select('*').eq('trip_id', tripId).order('joined_at', { ascending: true }).order('name', { ascending: true }),
      supabase.from('stops').select('*').eq('trip_id', tripId).order('pos', { ascending: true }),
      supabase
        .from('expenses')
        .select('*, expense_splits(*)')
        .eq('trip_id', tripId)
        .order('spent_on', { ascending: false })
        .order('created_at', { ascending: false }),
      supabase.from('settlement_payments').select('*').eq('trip_id', tripId).order('settled_at', { ascending: false }),
      supabase.from('checklist_items').select('*').eq('trip_id', tripId).order('is_done', { ascending: true }).order('created_at', { ascending: true }),
      supabase.from('activity_logs').select('*').eq('trip_id', tripId).order('created_at', { ascending: false }).limit(60),
    ]);

  if (membersRes.error) handleSupabaseError(membersRes.error);
  if (stopsRes.error) handleSupabaseError(stopsRes.error);
  if (expensesRes.error) handleSupabaseError(expensesRes.error);

  const expenses: Expense[] = (expensesRes.data ?? []).map((row) => {
    const rawSplits = (row as { expense_splits?: ExpenseSplit[] }).expense_splits ?? [];
    const { expense_splits: _drop, ...rest } = row as Expense & { expense_splits?: ExpenseSplit[] };
    return {
      ...rest,
      amount_cents: Number(rest.amount_cents),
      original_amount_cents: rest.original_amount_cents != null ? Number(rest.original_amount_cents) : null,
      fx_rate: Number(rest.fx_rate ?? 1),
      splits: rawSplits.map((s) => ({
        ...s,
        share_cents: Number(s.share_cents),
      })),
    };
  });

  const settlements: SettlementPayment[] = (settlementsRes.data ?? []).map((s) => ({
    ...(s as SettlementPayment),
    amount_cents: Number(s.amount_cents),
  }));

  const normalizedTrip: Trip = {
    ...(trip as Trip),
    budget_cents: trip.budget_cents != null ? Number(trip.budget_cents) : null,
  };

  return {
    trip: normalizedTrip,
    members: (membersRes.data ?? []) as Member[],
    stops: (stopsRes.data ?? []) as Stop[],
    expenses,
    settlements,
    checklist: (checklistRes.data ?? []) as ChecklistItem[],
    activity: (activityRes.data ?? []) as ActivityLog[],
  };
}

export async function createTrip(input: {
  name: string;
  origin: string;
  destination: string;
  intermediateStops?: string[];
  startDate: string;
  endDate: string;
  currency: string;
  budgetCents: number | null;
  description?: string;
  creatorName: string;
  creatorUpi?: string;
  defaultMode: TravelMode;
  adminPin?: string;
}): Promise<{ trip: Trip; member: Member }> {
  const joinCode = generateJoinCode(input.name);

  const { data: trip, error: tripErr } = await supabase
    .from('trips')
    .insert({
      name: input.name.trim(),
      origin: input.origin.trim(),
      destination: input.destination.trim(),
      start_date: input.startDate || null,
      end_date: input.endDate || null,
      currency: input.currency || 'INR',
      join_code: joinCode,
      status: 'active',
      description: input.description?.trim() || null,
      budget_cents: input.budgetCents,
      admin_pin: input.adminPin?.trim() || null,
      is_demo: false,
    })
    .select()
    .single();

  if (tripErr) handleSupabaseError(tripErr);

  const joinIso = input.startDate
    ? new Date(`${input.startDate}T00:00:00`).toISOString()
    : new Date().toISOString();

  const { data: member, error: memErr } = await supabase
    .from('members')
    .insert({
      trip_id: trip.id,
      name: input.creatorName.trim(),
      role: 'admin',
      joined_at: joinIso,
      avatar_color: pickAvatarColor(0),
      upi_id: input.creatorUpi?.trim() || null,
      note: 'Trip Admin',
    })
    .select()
    .single();

  if (memErr) handleSupabaseError(memErr);

  // Build ordered stop names: origin -> intermediates -> destination
  const stopNames = [
    input.origin.trim(),
    ...(input.intermediateStops ?? []).map((s) => s.trim()).filter(Boolean),
    input.destination.trim(),
  ].filter(Boolean);

  if (stopNames.length > 0) {
    const geocoded = await Promise.all(stopNames.map((n) => geocodePlaceGraceful(n)));
    const rows = stopNames.map((name, idx) => {
      const cur = geocoded[idx];
      const next = geocoded[idx + 1];
      const isLast = idx === stopNames.length - 1;
      const mode: TravelMode = isLast ? 'walk' : input.defaultMode;
      const metrics = cur && next ? estimateLegMetrics(cur, next, mode) : null;
      return {
        trip_id: trip.id,
        name,
        pos: (idx + 1) * 1000,
        mode_to_next: mode,
        arrival: idx === 0 && input.startDate ? new Date(`${input.startDate}T08:00:00`).toISOString() : null,
        departure: isLast && input.endDate ? new Date(`${input.endDate}T18:00:00`).toISOString() : null,
        duration_label: idx === 0 ? 'Origin' : isLast ? 'Destination' : 'Stopover',
        lat: cur?.lat ?? null,
        lng: cur?.lng ?? null,
        distance_to_next_km: metrics?.distanceKm ?? null,
        travel_minutes_to_next: metrics?.minutes ?? null,
      };
    });

    const { error: stopsErr } = await supabase.from('stops').insert(rows);
    if (stopsErr) handleSupabaseError(stopsErr);
  }

  await logActivity(
    trip.id,
    input.creatorName,
    'trip_created',
    `created ${input.name.trim()} (${input.origin.trim()} → ${input.destination.trim()})`
  );

  saveMemberId(trip.id, member.id);
  rememberTripId(trip.id);

  return { trip: trip as Trip, member: member as Member };
}

export async function updateTripSettings(
  tripId: string,
  patch: Partial<Pick<Trip, 'name' | 'origin' | 'destination' | 'start_date' | 'end_date' | 'currency' | 'budget_cents' | 'description' | 'status' | 'closed_at' | 'admin_pin'>>,
  actorName: string,
  summary: string
): Promise<void> {
  const { error } = await supabase.from('trips').update(patch).eq('id', tripId);
  if (error) handleSupabaseError(error);
  await logActivity(tripId, actorName, patch.status === 'closed' ? 'trip_closed' : patch.status === 'active' ? 'trip_reopened' : 'trip_updated', summary);
}

export async function resetDemoTrip(slug: 'rajasthan-demo' | 'goa-demo'): Promise<string> {
  const { data, error } = await supabase.rpc('reset_demo_trip', { p_slug: slug });
  if (error) handleSupabaseError(error);
  return String(data);
}

// Members
export async function joinOrAddMember(input: {
  tripId: string;
  name: string;
  role?: MemberRole;
  joinedAt: string;
  upiId?: string;
  note?: string;
  existingCount: number;
  actorName?: string;
  viaInvite?: boolean;
}): Promise<Member> {
  const { data, error } = await supabase
    .from('members')
    .insert({
      trip_id: input.tripId,
      name: input.name.trim(),
      role: input.role ?? 'member',
      joined_at: input.joinedAt,
      avatar_color: pickAvatarColor(input.existingCount),
      upi_id: input.upiId?.trim() || null,
      note: input.note?.trim() || null,
    })
    .select()
    .single();

  if (error) handleSupabaseError(error);

  await logActivity(
    input.tripId,
    input.actorName || input.name,
    'member_joined',
    input.viaInvite
      ? `joined the trip via invite link`
      : `added ${input.name.trim()} to the trip`
  );

  return data as Member;
}

export async function updateMember(
  tripId: string,
  memberId: string,
  patch: Partial<Pick<Member, 'name' | 'role' | 'joined_at' | 'left_at' | 'upi_id' | 'note'>>,
  actorName: string,
  summary: string,
  actionType = 'member_updated'
): Promise<void> {
  const { error } = await supabase
    .from('members')
    .update(patch)
    .eq('id', memberId)
    .eq('trip_id', tripId);

  if (error) handleSupabaseError(error);
  await logActivity(tripId, actorName, actionType, summary);
}

export async function removeMember(
  tripId: string,
  memberId: string,
  memberName: string,
  actorName: string
): Promise<void> {
  const { error } = await supabase
    .from('members')
    .delete()
    .eq('id', memberId)
    .eq('trip_id', tripId);

  if (error) {
    if (error.code === '23503') {
      throw new Error(
        `${memberName} is referenced in existing expenses or settlements. Mark them as "Left / Inactive" instead so historical splits stay accurate.`
      );
    }
    handleSupabaseError(error);
  }
  await logActivity(tripId, actorName, 'member_removed', `removed ${memberName} from the trip`);
}

// Recompute distance/time for consecutive stops seamlessly
async function syncAdjacentLegMetrics(tripId: string): Promise<void> {
  const { data: stops } = await supabase
    .from('stops')
    .select('*')
    .eq('trip_id', tripId)
    .order('pos', { ascending: true });
  if (!stops || stops.length === 0) return;

  const updates: PromiseLike<unknown>[] = [];
  for (let i = 0; i < stops.length; i++) {
    const cur = stops[i] as Stop;
    const next = stops[i + 1] as Stop | undefined;
    if (!next) {
      if (cur.distance_to_next_km !== null || cur.travel_minutes_to_next !== null) {
        updates.push(
          supabase
            .from('stops')
            .update({ distance_to_next_km: null, travel_minutes_to_next: null })
            .eq('id', cur.id)
        );
      }
      continue;
    }
    const est = estimateLegMetrics(cur, next, cur.mode_to_next);
    if (
      est &&
      (cur.distance_to_next_km !== est.distanceKm || cur.travel_minutes_to_next !== est.minutes)
    ) {
      updates.push(
        supabase
          .from('stops')
          .update({ distance_to_next_km: est.distanceKm, travel_minutes_to_next: est.minutes })
          .eq('id', cur.id)
      );
    }
  }
  if (updates.length > 0) await Promise.all(updates);
}

// Stops
export async function insertStop(input: {
  tripId: string;
  name: string;
  prevPos: number | null;
  nextPos: number | null;
  modeToNext: TravelMode;
  arrival: string | null;
  departure: string | null;
  durationLabel: string | null;
  notes: string | null;
  lat?: number | null;
  lng?: number | null;
  actorName: string;
  betweenLabel?: string;
}): Promise<Stop> {
  let lat = input.lat ?? null;
  let lng = input.lng ?? null;
  if (lat == null || lng == null) {
    const geo = await geocodePlaceGraceful(input.name);
    if (geo) {
      lat = geo.lat;
      lng = geo.lng;
    }
  }

  let pos: number;
  if (input.prevPos != null && input.nextPos != null) {
    pos = (input.prevPos + input.nextPos) / 2;
  } else if (input.prevPos != null) {
    pos = input.prevPos + 1000;
  } else if (input.nextPos != null) {
    pos = input.nextPos - 1000;
  } else {
    pos = 1000;
  }

  const { data, error } = await supabase
    .from('stops')
    .insert({
      trip_id: input.tripId,
      name: input.name.trim(),
      pos,
      mode_to_next: input.modeToNext,
      arrival: input.arrival,
      departure: input.departure,
      duration_label: input.durationLabel?.trim() || null,
      notes: input.notes?.trim() || null,
      lat,
      lng,
    })
    .select()
    .single();

  if (error) handleSupabaseError(error);

  // If fractional precision gets tight (< 0.01), reindex atomically
  if (input.prevPos != null && input.nextPos != null && Math.abs(input.nextPos - input.prevPos) < 0.05) {
    const { data: allStops } = await supabase
      .from('stops')
      .select('id')
      .eq('trip_id', input.tripId)
      .order('pos', { ascending: true });
    if (allStops) {
      await supabase.rpc('reorder_stops', {
        p_trip_id: input.tripId,
        p_stop_ids: allStops.map((s) => s.id),
        p_actor_name: input.actorName,
      });
    }
  }

  await syncAdjacentLegMetrics(input.tripId);

  await logActivity(
    input.tripId,
    input.actorName,
    'stop_added',
    input.betweenLabel
      ? `inserted stop ${input.name.trim()} ${input.betweenLabel}`
      : `added stop ${input.name.trim()} to the route`
  );

  return data as Stop;
}

export async function updateStopSafe(input: {
  stopId: string;
  tripId: string;
  name: string;
  modeToNext: TravelMode;
  arrival: string | null;
  departure: string | null;
  durationLabel: string | null;
  notes: string | null;
  lat: number | null;
  lng: number | null;
  expectedVersion: number | null;
  actorName: string;
  nameChanged?: boolean;
}): Promise<void> {
  let lat = input.lat;
  let lng = input.lng;
  if (input.nameChanged || (lat == null && lng == null)) {
    const geo = await geocodePlaceGraceful(input.name);
    if (geo) {
      lat = geo.lat;
      lng = geo.lng;
    }
  }

  const { error } = await supabase.rpc('update_stop_safe', {
    p_stop_id: input.stopId,
    p_trip_id: input.tripId,
    p_name: input.name.trim(),
    p_mode_to_next: input.modeToNext,
    p_arrival: input.arrival,
    p_departure: input.departure,
    p_duration_label: input.durationLabel?.trim() || null,
    p_notes: input.notes?.trim() || null,
    p_lat: lat,
    p_lng: lng,
    p_distance_to_next_km: null,
    p_travel_minutes_to_next: null,
    p_expected_version: input.expectedVersion,
    p_actor_name: input.actorName,
  });

  if (error) handleSupabaseError(error);
  await syncAdjacentLegMetrics(input.tripId);
}

export async function updateLegTravelMode(
  tripId: string,
  fromStop: Stop,
  toStop: Stop | undefined,
  mode: TravelMode,
  actorName: string
): Promise<void> {
  const est = toStop ? estimateLegMetrics(fromStop, toStop, mode) : null;
  const { error } = await supabase
    .from('stops')
    .update({
      mode_to_next: mode,
      distance_to_next_km: est?.distanceKm ?? fromStop.distance_to_next_km,
      travel_minutes_to_next: est?.minutes ?? fromStop.travel_minutes_to_next,
      version: (fromStop.version ?? 1) + 1,
      updated_at: new Date().toISOString(),
    })
    .eq('id', fromStop.id)
    .eq('trip_id', tripId);

  if (error) handleSupabaseError(error);

  await logActivity(
    tripId,
    actorName,
    'mode_changed',
    `changed travel mode ${fromStop.name}${toStop ? ` → ${toStop.name}` : ''} to ${mode}`
  );
}

export async function reorderStops(
  tripId: string,
  orderedIds: string[],
  actorName: string
): Promise<void> {
  const { error } = await supabase.rpc('reorder_stops', {
    p_trip_id: tripId,
    p_stop_ids: orderedIds,
    p_actor_name: actorName,
  });
  if (error) handleSupabaseError(error);
  await syncAdjacentLegMetrics(tripId);
}

export async function deleteStop(
  tripId: string,
  stopId: string,
  stopName: string,
  actorName: string
): Promise<void> {
  const { error } = await supabase
    .from('stops')
    .delete()
    .eq('id', stopId)
    .eq('trip_id', tripId);
  if (error) handleSupabaseError(error);
  await syncAdjacentLegMetrics(tripId);
  await logActivity(tripId, actorName, 'stop_removed', `removed stop ${stopName} from the route`);
}

// Expenses (atomic RPC with exact split sum validation + optimistic concurrency!)
export async function saveExpenseWithSplits(input: {
  expenseId: string | null;
  tripId: string;
  title: string;
  amountCents: number;
  category: ExpenseCategory;
  spentOn: string;
  spentAt: string | null;
  hasExplicitTime: boolean;
  payerId: string;
  splitType: SplitType;
  isFixed: boolean;
  stopId: string | null;
  notes: string | null;
  originalCurrency: string | null;
  originalAmountCents: number | null;
  fxRate: number;
  actorMemberId: string | null;
  actorName: string;
  expectedVersion: number | null;
  splits: SplitDraftInput[];
}): Promise<{ id: string; version: number }> {
  const { data, error } = await supabase.rpc('upsert_expense_with_splits', {
    p_expense_id: input.expenseId,
    p_trip_id: input.tripId,
    p_title: input.title.trim(),
    p_amount_cents: Math.round(input.amountCents),
    p_category: input.category,
    p_spent_on: input.spentOn,
    p_spent_at: input.spentAt,
    p_has_explicit_time: input.hasExplicitTime,
    p_payer_id: input.payerId,
    p_split_type: input.splitType,
    p_is_fixed: input.isFixed,
    p_stop_id: input.stopId,
    p_notes: input.notes?.trim() || null,
    p_original_currency: input.originalCurrency,
    p_original_amount_cents: input.originalAmountCents != null ? Math.round(input.originalAmountCents) : null,
    p_fx_rate: input.fxRate || 1,
    p_actor_member_id: input.actorMemberId,
    p_actor_name: input.actorName,
    p_expected_version: input.expectedVersion,
    p_splits: input.splits.map((s) => ({
      member_id: s.member_id,
      share_cents: Math.round(s.share_cents),
      override: Boolean(s.override),
      weight: s.weight ?? null,
    })),
  });

  if (error) handleSupabaseError(error);
  return data as { id: string; version: number };
}

export async function deleteExpense(
  tripId: string,
  expenseId: string,
  title: string,
  actorName: string
): Promise<void> {
  const { error } = await supabase
    .from('expenses')
    .delete()
    .eq('id', expenseId)
    .eq('trip_id', tripId);
  if (error) handleSupabaseError(error);
  await logActivity(tripId, actorName, 'expense_deleted', `deleted expense ${title}`);
}

// Settlements
export async function recordSettlementPayment(input: {
  tripId: string;
  fromMemberId: string;
  toMemberId: string;
  fromName: string;
  toName: string;
  amountCents: number;
  formattedAmount: string;
  method: PaymentMethod;
  note?: string;
  actorMemberId: string | null;
  actorName: string;
}): Promise<void> {
  const { error } = await supabase.from('settlement_payments').insert({
    trip_id: input.tripId,
    from_member_id: input.fromMemberId,
    to_member_id: input.toMemberId,
    amount_cents: Math.round(input.amountCents),
    method: input.method,
    note: input.note?.trim() || null,
    created_by_member_id: input.actorMemberId,
  });
  if (error) handleSupabaseError(error);
  await logActivity(
    input.tripId,
    input.actorName,
    'payment_settled',
    `recorded ${input.method.toUpperCase()} payment of ${input.formattedAmount} (${input.fromName} → ${input.toName})`
  );
}

export async function deleteSettlementPayment(
  tripId: string,
  paymentId: string,
  actorName: string
): Promise<void> {
  const { error } = await supabase
    .from('settlement_payments')
    .delete()
    .eq('id', paymentId)
    .eq('trip_id', tripId);
  if (error) handleSupabaseError(error);
  await logActivity(tripId, actorName, 'payment_reverted', 'reverted a recorded settlement payment');
}

// Collaborative Checklist
export async function addChecklistItem(input: {
  tripId: string;
  title: string;
  category: ChecklistCategory;
  assignedMemberId: string | null;
}): Promise<void> {
  const { error } = await supabase.from('checklist_items').insert({
    trip_id: input.tripId,
    title: input.title.trim(),
    category: input.category,
    assigned_member_id: input.assignedMemberId,
  });
  if (error) handleSupabaseError(error);
}

export async function toggleChecklistItem(itemId: string, isDone: boolean): Promise<void> {
  const { error } = await supabase
    .from('checklist_items')
    .update({ is_done: isDone })
    .eq('id', itemId);
  if (error) handleSupabaseError(error);
}

export async function deleteChecklistItem(itemId: string): Promise<void> {
  const { error } = await supabase.from('checklist_items').delete().eq('id', itemId);
  if (error) handleSupabaseError(error);
}

// Realtime Sync + Live Presence Subscription
export function subscribeToTripRealtime(
  tripId: string,
  me: PresencePeer | null,
  callbacks: {
    onDataChange: () => void;
    onPresenceChange: (peers: PresencePeer[]) => void;
    onStatusChange: (status: 'connecting' | 'live' | 'offline') => void;
  }
) {
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  const triggerRefresh = () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      callbacks.onDataChange();
    }, 180);
  };

  callbacks.onStatusChange('connecting');

  const channel = supabase
    .channel(`tripsplit-room-${tripId}`, {
      config: {
        presence: {
          key: me?.memberId || `guest-${Math.random().toString(36).slice(2, 8)}`,
        },
      },
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'trips', filter: `id=eq.${tripId}` }, triggerRefresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'members', filter: `trip_id=eq.${tripId}` }, triggerRefresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'stops', filter: `trip_id=eq.${tripId}` }, triggerRefresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses', filter: `trip_id=eq.${tripId}` }, triggerRefresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'expense_splits' }, triggerRefresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'settlement_payments', filter: `trip_id=eq.${tripId}` }, triggerRefresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'checklist_items', filter: `trip_id=eq.${tripId}` }, triggerRefresh)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'activity_logs', filter: `trip_id=eq.${tripId}` }, triggerRefresh)
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState<PresencePeer>();
      const unique = new Map<string, PresencePeer>();
      Object.values(state).forEach((entries) => {
        entries.forEach((p) => {
          if (p && p.memberId) unique.set(p.memberId, p);
        });
      });
      callbacks.onPresenceChange(Array.from(unique.values()));
    })
    .subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        callbacks.onStatusChange('live');
        if (me) {
          try {
            await channel.track(me);
          } catch {
            // ignore presence failure
          }
        }
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        callbacks.onStatusChange('offline');
      }
    });

  return {
    updatePresence: async (next: PresencePeer) => {
      try {
        await channel.track(next);
      } catch {
        // ignore
      }
    },
    unsubscribe: () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      void supabase.removeChannel(channel);
    },
  };
}

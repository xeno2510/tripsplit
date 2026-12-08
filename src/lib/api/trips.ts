import { supabase } from '../supabase';
import { estimateLegMetrics, geocodePlaceGraceful } from '../cities';
import { generateJoinCode, pickAvatarColor } from '../constants';
import { isEarlyLeaver, isLateJoiner } from '../math';
import { rememberTripId, saveMemberId } from '../storage';
import { handleSupabaseError } from '../apiErrors';
import { logActivity } from './activity';
import type {
  ActivityLog, ChecklistItem, Expense, ExpenseSplit, Member,
  SettlementPayment, Stop, TravelMode, Trip, TripBundle, TripSummaryCard,
} from '../../types';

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


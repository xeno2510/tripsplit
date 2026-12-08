import { supabase } from '../supabase';
import { estimateLegMetrics, geocodePlaceGraceful } from '../cities';
import { handleSupabaseError } from '../apiErrors';
import { logActivity } from './activity';
import type { Stop, TravelMode } from '../../types';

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


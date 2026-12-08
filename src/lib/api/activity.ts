import { supabase } from '../supabase';

export async function logActivity(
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


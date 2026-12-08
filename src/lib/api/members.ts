import { supabase } from '../supabase';
import { pickAvatarColor } from '../constants';
import { handleSupabaseError } from '../apiErrors';
import { logActivity } from './activity';
import type { Member, MemberRole } from '../../types';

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


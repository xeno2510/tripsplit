import { supabase } from '../supabase';
import { handleSupabaseError } from '../apiErrors';
import { logActivity } from './activity';
import type {
  ChecklistCategory, ExpenseCategory, PaymentMethod, SplitDraftInput, SplitType,
} from '../../types';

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

export type TripStatus = 'active' | 'closed';
export type MemberRole = 'admin' | 'member';
export type TravelMode = 'car' | 'bus' | 'train' | 'flight' | 'bike' | 'walk' | 'ferry';
export type ExpenseCategory = 'stay' | 'food' | 'transport' | 'activities' | 'shopping' | 'other';
export type SplitType = 'equal' | 'exact' | 'percentage' | 'shares';
export type PaymentMethod = 'upi' | 'cash' | 'bank' | 'card' | 'other';
export type ChecklistCategory = 'booking' | 'packing' | 'docs' | 'gear' | 'general';

export interface Trip {
  id: string;
  name: string;
  origin: string | null;
  destination: string | null;
  start_date: string | null;
  end_date: string | null;
  currency: string;
  join_code: string;
  status: TripStatus;
  description: string | null;
  budget_cents: number | null;
  is_demo: boolean;
  demo_slug: string | null;
  closed_at: string | null;
  admin_pin: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface Member {
  id: string;
  trip_id: string;
  name: string;
  role: MemberRole;
  joined_at: string;
  left_at: string | null;
  avatar_color: string;
  upi_id: string | null;
  email: string | null;
  note: string | null;
  updated_at?: string;
}

export interface Stop {
  id: string;
  trip_id: string;
  name: string;
  pos: number;
  mode_to_next: TravelMode;
  arrival: string | null;
  departure: string | null;
  duration_label: string | null;
  notes: string | null;
  lat: number | null;
  lng: number | null;
  distance_to_next_km: number | null;
  travel_minutes_to_next: number | null;
  version: number;
  created_at?: string;
  updated_at?: string;
}

export interface ExpenseSplit {
  id: string;
  expense_id: string;
  member_id: string;
  share_cents: number;
  override: boolean;
  weight?: number | null;
}

export interface Expense {
  id: string;
  trip_id: string;
  title: string;
  amount_cents: number;
  category: ExpenseCategory;
  spent_on: string;
  spent_at: string | null;
  has_explicit_time: boolean;
  payer_id: string;
  split_type: SplitType;
  is_fixed: boolean;
  stop_id: string | null;
  notes: string | null;
  original_currency: string | null;
  original_amount_cents: number | null;
  fx_rate: number;
  created_by_member_id: string | null;
  version: number;
  created_at: string;
  updated_at: string;
  splits: ExpenseSplit[];
}

export interface SettlementPayment {
  id: string;
  trip_id: string;
  from_member_id: string;
  to_member_id: string;
  amount_cents: number;
  method: PaymentMethod;
  note: string | null;
  settled_at: string;
  created_by_member_id: string | null;
}

export interface ChecklistItem {
  id: string;
  trip_id: string;
  title: string;
  category: ChecklistCategory;
  is_done: boolean;
  assigned_member_id: string | null;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  trip_id: string;
  actor_name: string;
  action_type: string;
  summary: string;
  meta: Record<string, unknown>;
  created_at: string;
}

export interface TripBundle {
  trip: Trip;
  members: Member[];
  stops: Stop[];
  expenses: Expense[];
  settlements: SettlementPayment[];
  checklist: ChecklistItem[];
  activity: ActivityLog[];
}

export interface TripSummaryCard {
  trip: Trip;
  memberCount: number;
  stopCount: number;
  expenseCount: number;
  totalCents: number;
  stopNames: string[];
  lateJoinerCount: number;
  earlyLeaverCount: number;
}

export interface MemberBalance {
  memberId: string;
  name: string;
  role: MemberRole;
  avatarColor: string;
  upiId: string | null;
  joinedAt: string;
  leftAt: string | null;
  paidCents: number;
  consumedCents: number;
  expenseNetCents: number; // paid - consumed (before recorded settlements)
  settledOutCents: number; // cash sent in recorded settlement_payments
  settledInCents: number;  // cash received in recorded settlement_payments
  remainingNetCents: number; // expenseNet + settledOut - settledIn
  expenseCount: number;
  overrideCount: number;
}

export interface Transfer {
  fromId: string;
  toId: string;
  amountCents: number;
}

export interface EligibilityResult {
  eligible: boolean;
  reason: 'eligible' | 'joined_later' | 'left_earlier';
  label: string;
}

export interface SplitDraftInput {
  member_id: string;
  share_cents: number;
  override: boolean;
  weight?: number | null;
}

export interface PresencePeer {
  memberId: string;
  name: string;
  color: string;
  role: MemberRole;
  tab: string;
  onlineAt: string;
}

export type WorkspaceTab = 'route' | 'expenses' | 'balances' | 'analysis' | 'group';

/**
 * Barrel module re-exporting TripSplit's domain-separated Supabase API layer.
 * Individual domain modules live under `./api/*`, `./apiErrors`, `./storage`, and `./realtime`.
 */
export { ConflictError } from './apiErrors';
export { getSavedMemberId, saveMemberId, rememberTripId, getRememberedTripIds } from './storage';
export {
  subscribeToTripRealtime,
  type SyncStatus,
  type RealtimeCallbacks,
  type TripRealtimeSubscription,
} from './realtime';
export {
  listFeaturedTrips,
  findTripByCode,
  loadTripBundle,
  createTrip,
  updateTripSettings,
  resetDemoTrip,
} from './api/trips';
export { joinOrAddMember, updateMember, removeMember } from './api/members';
export {
  insertStop,
  updateStopSafe,
  updateLegTravelMode,
  reorderStops,
  deleteStop,
} from './api/stops';
export {
  saveExpenseWithSplits,
  deleteExpense,
  recordSettlementPayment,
  deleteSettlementPayment,
  addChecklistItem,
  toggleChecklistItem,
  deleteChecklistItem,
} from './api/expenses';

/**
 * Safe `localStorage` persistence helpers for active member identity per trip
 * and recently visited trips. Degrades cleanly in private browsing / SSR / Node.
 */

const MEMBER_KEY_PREFIX = 'tripsplit_member_';
const RECENT_TRIPS_KEY = 'tripsplit_recent_trips';
const MAX_RECENT_TRIPS = 12;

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
    // Ignore storage quota or private-mode security errors
  }
}

export function rememberTripId(tripId: string): void {
  try {
    const list = getRememberedTripIds();
    const next = [tripId, ...list.filter((id) => id !== tripId)].slice(0, MAX_RECENT_TRIPS);
    localStorage.setItem(RECENT_TRIPS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private-mode security errors
  }
}

export function getRememberedTripIds(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_TRIPS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}

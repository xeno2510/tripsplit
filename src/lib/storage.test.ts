import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getRememberedTripIds,
  getSavedMemberId,
  rememberTripId,
  saveMemberId,
} from './storage';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => store.clear(),
  };
}

describe('storage helpers', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('persists and retrieves member identity scoped by tripId', () => {
    expect(getSavedMemberId('trip-1')).toBeNull();
    saveMemberId('trip-1', 'member-a');
    saveMemberId('trip-2', 'member-b');
    expect(getSavedMemberId('trip-1')).toBe('member-a');
    expect(getSavedMemberId('trip-2')).toBe('member-b');
  });

  it('deduplicates recent trip IDs in LIFO order and caps at 12 entries', () => {
    for (let i = 1; i <= 15; i++) {
      rememberTripId(`trip-${i}`);
    }
    const list = getRememberedTripIds();
    expect(list).toHaveLength(12);
    expect(list[0]).toBe('trip-15');
    expect(list[11]).toBe('trip-4');

    rememberTripId('trip-10');
    const updated = getRememberedTripIds();
    expect(updated[0]).toBe('trip-10');
    expect(updated.filter((id) => id === 'trip-10')).toHaveLength(1);
    expect(updated).toHaveLength(12);
  });

  it('handles corrupt or non-array JSON safely', () => {
    localStorage.setItem('tripsplit_recent_trips', '{broken-json');
    expect(getRememberedTripIds()).toEqual([]);

    localStorage.setItem('tripsplit_recent_trips', '{"not":"array"}');
    expect(getRememberedTripIds()).toEqual([]);

    localStorage.setItem('tripsplit_recent_trips', '["valid-1", 42, null, "valid-2"]');
    expect(getRememberedTripIds()).toEqual(['valid-1', 'valid-2']);
  });

  it('degrades gracefully when localStorage throws SecurityError or QuotaExceededError', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    });
    expect(() => saveMemberId('t', 'm')).not.toThrow();
    expect(() => rememberTripId('t')).not.toThrow();
    expect(getSavedMemberId('t')).toBeNull();
    expect(getRememberedTripIds()).toEqual([]);
  });
});

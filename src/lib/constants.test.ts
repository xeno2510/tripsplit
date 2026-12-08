import { describe, expect, it, vi } from 'vitest';
import {
  CATEGORIES,
  CATEGORY_MAP,
  CURRENCIES,
  CURRENCY_MAP,
  TRAVEL_MODES,
  TRAVEL_MODE_MAP,
  generateJoinCode,
  getSuggestedFxRate,
} from './constants';

vi.mock('./supabase', () => ({
  supabase: {},
  isSupabaseConfigured: false,
}));

import { ConflictError } from './api';

describe('Domain Constants & Contracts', () => {
  it('covers all 6 required expense categories from the specification', () => {
    const required = ['stay', 'food', 'transport', 'activities', 'shopping', 'other'];
    const ids = CATEGORIES.map((c) => c.id);
    for (const r of required) {
      expect(ids).toContain(r);
      expect(CATEGORY_MAP[r as keyof typeof CATEGORY_MAP]?.label).toBeTruthy();
    }
  });

  it('covers all 6 required travel modes plus ferry', () => {
    const required = ['car', 'bus', 'train', 'flight', 'bike', 'walk', 'ferry'];
    const ids = TRAVEL_MODES.map((m) => m.id);
    for (const r of required) {
      expect(ids).toContain(r);
      expect(TRAVEL_MODE_MAP[r as keyof typeof TRAVEL_MODE_MAP]?.color).toMatch(/^#/);
    }
  });

  it('provides consistent currency metadata and deterministic FX rate suggestions', () => {
    expect(CURRENCIES.length).toBeGreaterThanOrEqual(8);
    expect(CURRENCY_MAP.INR.decimals).toBe(2);
    expect(CURRENCY_MAP.JPY.decimals).toBe(0);
    expect(getSuggestedFxRate('INR', 'INR')).toBe(1);
    expect(getSuggestedFxRate('USD', 'INR')).toBeGreaterThan(50);
    expect(getSuggestedFxRate('INR', 'USD')).toBeGreaterThan(0);
    expect(getSuggestedFxRate('INR', 'USD')).toBeLessThan(1);
  });

  it('generates valid, non-ambiguous join codes', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const code = generateJoinCode('Rajasthan Trip');
      expect(code).toMatch(/^[A-Z2-9]{6,10}$/);
      expect(code).not.toMatch(/[01IO]/);
      seen.add(code);
    }
    expect(seen.size).toBeGreaterThan(20);
  });

  it('constructs ConflictError with distinct name for optimistic concurrency handling', () => {
    const err = new ConflictError('Server v3 vs local v2');
    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(ConflictError);
    expect(err.name).toBe('ConflictError');
    expect(err.message).toContain('Server v3');
  });
});

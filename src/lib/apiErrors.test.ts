import { describe, expect, it } from 'vitest';
import { ConflictError, handleSupabaseError } from './apiErrors';

describe('apiErrors', () => {
  it('constructs ConflictError with preserved name and message', () => {
    const err = new ConflictError('Stop was edited by another member');
    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(ConflictError);
    expect(err.name).toBe('ConflictError');
    expect(err.message).toBe('Stop was edited by another member');
  });

  it('maps CONFLICT_VERSION errors to ConflictError with stripped prefix', () => {
    expect(() =>
      handleSupabaseError({ message: 'CONFLICT_VERSION: Row version changed from 2 to 3' })
    ).toThrow(ConflictError);

    try {
      handleSupabaseError({ message: 'CONFLICT_VERSION: Stale stop edit' });
    } catch (err) {
      expect(err).toBeInstanceOf(ConflictError);
      expect((err as Error).message).toBe('Stale stop edit');
    }
  });

  it('strips uppercase PostgreSQL domain prefixes on standard errors', () => {
    expect(() =>
      handleSupabaseError({ message: 'TRIP_CLOSED: Cannot modify a closed trip' })
    ).toThrow('Cannot modify a closed trip');

    expect(() =>
      handleSupabaseError({ message: 'INVALID_SPLITS: Split total does not match expense' })
    ).toThrow('Split total does not match expense');
  });

  it('falls back to a safe generic error when message or error object is missing', () => {
    expect(() => handleSupabaseError(null)).toThrow('Unexpected database error');
    expect(() => handleSupabaseError({})).toThrow('Unexpected database error');
  });
});

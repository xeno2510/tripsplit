/** Optimistic concurrency conflict thrown when a server row version advances past the client's view. */
export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

/**
 * Translates raw Supabase / PostgreSQL RPC errors into domain-specific typed errors
 * while stripping internal uppercase error prefixes (e.g. `TRIP_CLOSED:`).
 */
export function handleSupabaseError(err: { message?: string; code?: string } | null): never {
  const msg = err?.message || 'Unexpected database error. Please try again.';
  if (msg.includes('CONFLICT_VERSION')) {
    throw new ConflictError(msg.replace(/^CONFLICT_VERSION:\s*/i, ''));
  }
  const clean = msg.replace(/^[A-Z_]+:\s*/, '');
  throw new Error(clean);
}

/** Shared input validation for the internal master-data read services. */

/** A read input was malformed; thrown before any database access. */
export class ReadInputError extends Error {
  readonly code = 'invalid_request';

  constructor(message: string) {
    super(message);
    this.name = 'ReadInputError';
  }
}

/** A record id crosses the seam as a positive bigint, never a JS number. */
export function assertId(value: unknown, label: string): bigint {
  if (typeof value !== 'bigint' || value <= 0n) {
    throw new ReadInputError(label + ' must be a positive bigint, got ' + String(value));
  }
  return value;
}

/** Optional company scope; undefined means unscoped, never null. */
export function assertOptionalId(value: unknown, label: string): bigint | undefined {
  if (value === undefined) return undefined;
  return assertId(value, label);
}

export const DEFAULT_PAGE_LIMIT = 50;
export const MAX_PAGE_LIMIT = 200;

/** Bounded offset paging: limit 1..200 (default 50), offset >= 0 (default 0). */
export function pageBounds(
  limit: unknown,
  offset: unknown,
): { readonly limit: number; readonly offset: number } {
  if (limit === undefined) {
    if (offset !== undefined) {
      if (typeof offset !== 'number' || !Number.isInteger(offset) || offset < 0) {
        throw new ReadInputError('offset must be a non-negative integer, got ' + String(offset));
      }
      return { limit: DEFAULT_PAGE_LIMIT, offset };
    }
    return { limit: DEFAULT_PAGE_LIMIT, offset: 0 };
  }
  if (
    typeof limit !== 'number' ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > MAX_PAGE_LIMIT
  ) {
    throw new ReadInputError(
      'limit must be an integer between 1 and ' + MAX_PAGE_LIMIT + ', got ' + String(limit),
    );
  }
  if (offset === undefined) return { limit, offset: 0 };
  if (typeof offset !== 'number' || !Number.isInteger(offset) || offset < 0) {
    throw new ReadInputError('offset must be a non-negative integer, got ' + String(offset));
  }
  return { limit, offset };
}

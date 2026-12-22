// Port of l10n_pl_edi/exceptions.py (Odoo 20): the typed KSeF failures.
//
// Odoo's classes extend UserError; there is no ORM here, so they extend Error
// and the caller decides how to surface them. The class names, the inheritance
// (a timeout is an unavailable KSeF) and the retry-after parsing are preserved.

/** KSeFRateLimitError (exceptions.py:4-9): a 429, with the Retry-After delay. */
export class KsefRateLimitError extends Error {
  readonly retryAfter: number | null;

  constructor(message: string, retryAfter?: number | string | null) {
    super(message);
    this.name = 'KsefRateLimitError';
    // Python: int(retry_after) if retry_after else None.
    this.retryAfter = retryAfter ? Number(retryAfter) : null;
  }
}

/**
 * KSeFUnavailableError (exceptions.py:11-13): KSeF could not be reached or
 * failed on its side (connection error, timeout, 5xx answer).
 */
export class KsefUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'KsefUnavailableError';
  }
}

/** KSeFTimeoutError (exceptions.py:15-16): a request timed out; still unavailable. */
export class KsefTimeoutError extends KsefUnavailableError {
  constructor(message: string) {
    super(message);
    this.name = 'KsefTimeoutError';
  }
}

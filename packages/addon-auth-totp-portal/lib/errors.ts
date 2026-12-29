// Pure port of the error message selection in the TOTP enable dialog.
// Source: odoo-old/addons/auth_totp_portal/static/src/interactions/totp_enable.js:171-176

/** English msgids of the two fallbacks (:174-175). Translation stays with the caller. */
export const TOTP_ERROR_FALLBACKS = {
  verificationFailed: 'Verification failed, please double-check the 6-digit code',
  operationFailed: 'Operation failed for unknown reason.',
} as const;

/** Translated replacements for the English fallbacks. */
export interface TotpErrorFallbacks {
  verificationFailed?: string;
  operationFailed?: string;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

/**
 * The nested ternary at :172-176: no `message` shows the error itself; a
 * `message` without `data` shows its own `message` or the verification
 * fallback; a `message.data` shows `data.message` or the generic fallback.
 *
 * The exact source shape is kept: an ordinary Error has a string message, so it
 * lands on the verification fallback, as it does in Odoo.
 */
export function totpErrorMessage(error: unknown, fallbacks: TotpErrorFallbacks = {}): string {
  const verificationFailed =
    fallbacks.verificationFailed ?? TOTP_ERROR_FALLBACKS.verificationFailed;
  const operationFailed = fallbacks.operationFailed ?? TOTP_ERROR_FALLBACKS.operationFailed;

  const message = asRecord(error)?.['message'];
  if (!message) {
    return String(error);
  }
  const data = asRecord(message)?.['data'];
  if (!data) {
    return nonEmptyString(asRecord(message)?.['message']) ?? verificationFailed;
  }
  return nonEmptyString(asRecord(data)?.['message']) ?? operationFailed;
}

// Pure ports of the `payment` base utilities that payment_asiapay calls.
//
// Source: odoo-old/addons/payment/utils.py (Odoo 20 @ 67611077d3ee). They are
// re-exported here because the addon's behavior is only expressible with
// them; recordsets and the HTTP exception stay in the caller.

import { Buffer } from 'node:buffer';
import { timingSafeEqual } from 'node:crypto';

/** Python `fields.Datetime.now().strftime('%Y%m%d%H%M%S')`, in UTC. */
function formatDatetime(date: Date): string {
  const pad = (value: number, width = 2) => String(value).padStart(width, '0');
  return [
    pad(date.getUTCFullYear(), 4),
    pad(date.getUTCMonth() + 1),
    pad(date.getUTCDate()),
    pad(date.getUTCHours()),
    pad(date.getUTCMinutes()),
    pad(date.getUTCSeconds()),
  ].join('');
}

/**
 * `singularize_reference_prefix` (utils.py:116-149): suffix the prefix with
 * the current UTC datetime so it is distinguishable from a large sequence.
 * A null prefix becomes 'tx'. With `maxLength`, the prefix is first cut (by
 * code point, like Python slicing) so the result fits exactly.
 *
 * Odoo asserts `max_length >= 1 + len(separator) + 14`; a shorter maximum
 * throws here. The result is not unique by construction: Odoo's base
 * reference computation still appends a sequence number on collision.
 */
export function singularizeReferencePrefix(
  prefix: string | null | undefined = 'tx',
  separator = '-',
  maxLength?: number | null,
  now: Date = new Date(),
): string {
  let value = prefix ?? 'tx';
  if (maxLength) {
    const datetimeLength = 14;
    const keep = maxLength - separator.length - datetimeLength;
    if (keep < 1) {
      throw new Error(
        `maxLength must be at least ${1 + separator.length + datetimeLength} for separator '${separator}'`,
      );
    }
    value = [...value].slice(0, keep).join('');
  }
  return `${value}${separator}${formatDatetime(now)}`;
}

/**
 * `get_language_code` (utils.py:194-212): the mapping entry for the tag, else
 * for its country code prefix, else for the fallback key. Returns null where
 * Python returns None (no mapping entry at all).
 */
export function getLanguageCode(
  lang: string,
  mapping: Readonly<Record<string, string>>,
  fallback = 'en',
): string | null {
  let languageCode = mapping[lang];
  if (!languageCode) {
    const countryCode = lang.split('_')[0] as string;
    languageCode = mapping[countryCode];
  }
  if (!languageCode) {
    languageCode = mapping[fallback];
  }
  return languageCode ?? null;
}

function constantTimeEquals(left: string, right: string): boolean {
  const leftBytes = Buffer.from(left, 'utf8');
  const rightBytes = Buffer.from(right, 'utf8');
  if (leftBytes.length !== rightBytes.length) {
    return false;
  }
  return timingSafeEqual(leftBytes, rightBytes);
}

/** The pure decision of `verify_signature` (utils.py:248-263). */
export type SignatureVerification = 'valid' | 'missing-signature' | 'invalid-signature';

/**
 * `verify_signature` (utils.py:248-263): a missing received signature, a
 * missing expected signature or a mismatch is rejected. Odoo raises
 * `Forbidden`; the caller maps these values to its own error.
 */
export function verifySignature(
  receivedSignature: string | null | undefined,
  expectedSignature: string | null | undefined,
): SignatureVerification {
  if (!receivedSignature) {
    return 'missing-signature';
  }
  if (!expectedSignature || !constantTimeEquals(receivedSignature, expectedSignature)) {
    return 'invalid-signature';
  }
  return 'valid';
}

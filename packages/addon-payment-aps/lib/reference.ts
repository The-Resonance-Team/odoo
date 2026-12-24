// Transaction reference prefix of Odoo 20 payment_aps
// (payment_transaction.py:18-38) and the payment helper it delegates to
// (payment/utils.py:116-143).

const DATETIME_LENGTH = 14;

function formatUtcDateTime(now: Date): string {
  const pad = (value: number, length = 2) => String(value).padStart(length, '0');
  return [
    pad(now.getUTCFullYear(), 4),
    pad(now.getUTCMonth() + 1),
    pad(now.getUTCDate()),
    pad(now.getUTCHours()),
    pad(now.getUTCMinutes()),
    pad(now.getUTCSeconds()),
  ].join('');
}

/**
 * `payment_utils.singularize_reference_prefix` (payment/utils.py:116-143):
 * suffix the prefix with the UTC datetime. `now` is explicit instead of
 * `fields.Datetime.now()`, so the result is deterministic.
 *
 * Odoo's `assert` on `max_length` becomes a thrown Error.
 */
export function singularizeReferencePrefix(
  now: Date,
  prefix: string | null = 'tx',
  separator = '-',
  maxLength?: number,
): string {
  let value = prefix ?? 'tx'; // Python only replaces None, not ''.
  if (maxLength) {
    if (maxLength < 1 + separator.length + DATETIME_LENGTH) {
      throw new Error(
        `maxLength must be at least ${1 + separator.length + DATETIME_LENGTH} for ${separator}`,
      );
    }
    value = value.slice(0, maxLength - separator.length - DATETIME_LENGTH);
  }
  return `${value}${separator}${formatUtcDateTime(now)}`;
}

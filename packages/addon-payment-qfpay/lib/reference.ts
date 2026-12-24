// QFPay transaction reference constraints.
// Source: addons/payment_qfpay/models/payment_transaction.py:17-58 and
// addons/payment/utils.py:116-143 (Odoo 20 @ 67611077d3ee).

/** QFPay references are at most 128 characters (payment_transaction.py:30-31). */
export const QFPAY_MAX_REFERENCE_LENGTH = 128;

const DATETIME_LENGTH = 14;

export interface SingularizeOptions {
  /** Separator between prefix and datetime suffix; Odoo's default is '-'. */
  readonly separator?: string;
  /** Truncate the prefix so the result is at most this long. */
  readonly maxLength?: number;
  /** Injectable clock for tests; defaults to the current local time. */
  readonly now?: Date;
}

function formatDatetime(now: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return (
    `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}` +
    `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  );
}

/**
 * `payment_utils.singularize_reference_prefix` (payment/utils.py:116-143):
 * the prefix suffixed with the local datetime, truncated first when
 * `maxLength` is set. QFPay passes maxLength 128 (payment_transaction.py:47).
 * The prefix is measured in code points, like Python slicing.
 */
export function singularizeReferencePrefix(
  prefix?: string | null,
  options: SingularizeOptions = {},
): string {
  const separator = options.separator ?? '-';
  let value = prefix ?? 'tx';
  if (options.maxLength) {
    if (options.maxLength < 1 + separator.length + DATETIME_LENGTH) {
      throw new Error(`maxLength must be at least ${1 + separator.length + DATETIME_LENGTH}`);
    }
    value = [...value].slice(0, options.maxLength - separator.length - DATETIME_LENGTH).join('');
  }
  return `${value}${separator}${formatDatetime(options.now ?? new Date())}`;
}

/** Whether a reference fits QFPay's 128-character limit, counted in code points. */
export function isReferenceLengthValid(reference: string): boolean {
  return [...reference].length <= QFPAY_MAX_REFERENCE_LENGTH;
}

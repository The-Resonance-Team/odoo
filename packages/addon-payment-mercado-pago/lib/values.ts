// Small value conversions shared by the ported payload builders.

/** Python float(): a missing value raises, a numeric string converts. */
export function toFloat(value: unknown): number {
  if (value === null || value === undefined) {
    throw new TypeError("float() argument must be a string or a number, not 'NoneType'");
  }
  const result = Number(value);
  if (Number.isNaN(result)) throw new TypeError(`could not convert ${String(value)} to float`);
  return result;
}

/** Python int(): truncates toward zero. */
export function toInt(value: unknown): number {
  if (value === null || value === undefined) {
    throw new TypeError("int() argument must be a string or a number, not 'NoneType'");
  }
  const result = Number(value);
  if (Number.isNaN(result)) throw new TypeError(`invalid literal for int(): ${String(value)}`);
  return Math.trunc(result);
}

/**
 * payment_utils.split_partner_name (addons/payment/utils.py:231-242), needed
 * by the payment request payload: first name is every word but the last.
 */
export function splitPartnerName(partnerName: string): readonly [string, string] {
  const parts = partnerName.split(/\s+/).filter((part) => part !== '');
  if (parts.length === 0) throw new RangeError('cannot split an empty partner name');
  if (parts.length === 1) return [parts[0], ''];
  return [parts.slice(0, -1).join(' '), parts[parts.length - 1]];
}

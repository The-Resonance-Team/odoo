import { createHash } from 'node:crypto';

import { formatPythonValue, unquotePlus } from './python';

/** The parameter prefixes Buckaroo includes in the signature. */
const SIGNED_KEY_PREFIXES = ['add_', 'brq_', 'cust_'] as const;

/**
 * Port of `PaymentProvider._buckaroo_generate_digital_sign`
 * (payment_provider.py:66-98): filter, case-insensitively sort, concatenate
 * `key=value` pairs, append the secret key and SHA-1 the result.
 *
 * Incoming values are URL-decoded and `brq_signature` is ignored; outgoing
 * values are signed as given.
 */
export function generateDigitalSign(
  values: Readonly<Record<string, unknown>>,
  secretKey: string,
  incoming = true,
): string {
  const items: [string, unknown][] = incoming
    ? Object.entries(values)
        .filter(([key]) => key.toLowerCase() !== 'brq_signature')
        .map(([key, value]) => [key, typeof value === 'string' ? unquotePlus(value) : value])
    : Object.entries(values);
  const filtered = items.filter(([key]) =>
    SIGNED_KEY_PREFIXES.some((prefix) => key.toLowerCase().startsWith(prefix)),
  );
  const sorted = filtered.sort(([left], [right]) => {
    const a = left.toLowerCase();
    const b = right.toLowerCase();
    return a < b ? -1 : a > b ? 1 : 0;
  });
  const signString = sorted.map(([key, value]) => `${key}=${formatPythonValue(value)}`).join('');
  return createHash('sha1').update(`${signString}${secretKey}`, 'utf8').digest('hex');
}

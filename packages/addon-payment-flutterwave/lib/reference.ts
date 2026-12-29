import { PROVIDER_CODE } from './const';

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** Odoo's `fields.Datetime.now()` is naive UTC; the caller supplies the instant. */
function odooDatetime(now: Date): string {
  return (
    `${now.getUTCFullYear()}${pad2(now.getUTCMonth() + 1)}${pad2(now.getUTCDate())}` +
    `${pad2(now.getUTCHours())}${pad2(now.getUTCMinutes())}${pad2(now.getUTCSeconds())}`
  );
}

/**
 * Port of `payment_utils.singularize_reference_prefix` for the call made by
 * `_compute_reference` (payment/utils.py): the prefix, a separator and the UTC
 * datetime. The `max_length` argument is never passed by this addon.
 */
export function singularizeReferencePrefix(
  prefix: string | null | undefined,
  separator: string,
  now: Date,
): string {
  return `${prefix ?? 'tx'}${separator}${odooDatetime(now)}`;
}

export interface ReferencePrefixInput {
  readonly providerCode: string;
  readonly prefix?: string | null;
  readonly separator?: string;
  readonly computePrefix?: () => string | null | undefined;
  readonly now: Date;
}

export interface ReferencePrefix {
  readonly prefix: string | null;
  readonly singularized: boolean;
}

// _compute_reference (payment_transaction.py:20-47)
export function computeReferencePrefix(input: ReferencePrefixInput): ReferencePrefix {
  const separator = input.separator ?? '-';
  if (input.providerCode !== PROVIDER_CODE) {
    return { prefix: input.prefix ?? null, singularized: false };
  }
  let prefix = input.prefix;
  if (!prefix) prefix = input.computePrefix?.() || null;
  return { prefix: singularizeReferencePrefix(prefix, separator, input.now), singularized: true };
}

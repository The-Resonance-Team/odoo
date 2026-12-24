// Reference computation of Odoo 20 `payment_worldline`.
// Source: odoo-old/addons/payment_worldline/models/payment_transaction.py
// `_compute_reference` and the `payment_utils.singularize_reference_prefix`
// helper it calls (addons/payment/utils.py) at the pinned 67611077d3ee.
// The uniqueness search and the sequence suffix are storage-backed.

import { MAX_REFERENCE_LENGTH, PROVIDER_CODE, REFERENCE_PREFIX } from './const';

/** The `%Y%m%d%H%M%S` UTC datetime, like `fields.Datetime.now()` formatting. */
function formatDatetime(date: Date): string {
  const pad = (value: number, width = 2): string => String(value).padStart(width, '0');
  return (
    `${pad(date.getUTCFullYear(), 4)}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}`
  );
}

/**
 * `payment_utils.singularize_reference_prefix`: suffix the prefix with the
 * current datetime so that it belongs to a single-element sequence.
 */
export function singularizeReferencePrefix(
  prefix: string | null | undefined,
  separator: string,
  maxLength: number | undefined,
  now: Date,
): string {
  let effectivePrefix = prefix ?? 'tx';
  if (maxLength) {
    const datetimeLength = 14;
    if (maxLength < 1 + separator.length + datetimeLength) {
      throw new RangeError(
        'maxLength must leave room for one character, the separator and the datetime',
      );
    }
    effectivePrefix = effectivePrefix.slice(0, maxLength - separator.length - datetimeLength);
  }
  return `${effectivePrefix}${separator}${formatDatetime(now)}`;
}

export interface ReferenceInput {
  readonly providerCode: string;
  /** The reference the base computation produced. */
  readonly reference: string;
  readonly separator?: string;
  readonly now: Date;
}

export interface ReferenceResult {
  /** The reference to keep, or the prefix to recompute from when `recomputed`. */
  readonly reference: string;
  /** True when the caller must recompute with `reference` as prefix. */
  readonly recomputed: boolean;
}

/**
 * `_compute_reference` override: Worldline merchant references are at most 30
 * characters, so a longer one is recomputed from the singularized `WL` prefix.
 */
export function computeReference(input: ReferenceInput): ReferenceResult {
  if (input.providerCode !== PROVIDER_CODE) {
    return { reference: input.reference, recomputed: false };
  }
  if ([...input.reference].length <= MAX_REFERENCE_LENGTH) {
    return { reference: input.reference, recomputed: false };
  }
  return {
    reference: singularizeReferencePrefix(
      REFERENCE_PREFIX,
      input.separator ?? '-',
      undefined,
      input.now,
    ),
    recomputed: true,
  };
}

// Pure port of the Redsys branch of payment.transaction._compute_reference
// (payment_redsys/models/payment_transaction.py:32-54) and of the create()
// provider reference (:21-30). Database uniqueness searches and the parent
// implementation stay with the caller.

export const REFERENCE_SEPARATOR = 'S';
const MAX_TIMESTAMP_DIGITS = 10;

/**
 * `str(int(fields.Datetime.now().timestamp()))[-10:]`
 * (payment_transaction.py:52): the last ten digits of the epoch seconds.
 */
export function referencePrefix(now: Date): string {
  return String(Math.trunc(now.getTime() / 1000)).slice(-MAX_TIMESTAMP_DIGITS);
}

export interface RedsysReferenceInput {
  readonly now: Date;
  /**
   * References the caller's search returned for the prefix and separator,
   * including the bare prefix when it exists.
   */
  readonly existingReferences?: readonly string[];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * The reference the parent algorithm returns once Redsys supplied the prefix
 * and separator: the prefix alone, or `prefix + 'S' + next sequence number`
 * when a reference with that prefix already exists.
 */
export function computeRedsysReference({
  now,
  existingReferences = [],
}: RedsysReferenceInput): string {
  const prefix = referencePrefix(now);
  if (!existingReferences.includes(prefix)) return prefix;
  const pattern = new RegExp(`^${escapeRegExp(prefix)}${REFERENCE_SEPARATOR}(\\d+)$`);
  let maxSequence = 0;
  for (const reference of existingReferences) {
    const match = pattern.exec(reference);
    if (match) maxSequence = Math.max(maxSequence, Number.parseInt(match[1], 10));
  }
  return `${prefix}${REFERENCE_SEPARATOR}${maxSequence + 1}`;
}

/**
 * `create` (payment_transaction.py:21-30): the Redsys provider reference starts
 * as the transaction reference, or null when the caller should delegate.
 */
export function initialProviderReference(providerCode: string, reference: string): string | null {
  return providerCode === 'redsys' ? reference : null;
}

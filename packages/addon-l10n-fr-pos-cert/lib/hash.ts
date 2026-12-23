import { createHash } from 'node:crypto';

/**
 * `pos.order._compute_hash` (models/pos.py:95-100): SHA-256, hex digest, of
 * the previous order's hash concatenated with this order's canonical string.
 */
export function computeOrderHash(previousHash: string, stringToHash: string): string {
  return createHash('sha256')
    .update(previousHash + stringToHash, 'utf8')
    .digest('hex');
}

/** The previous order's stored hash, when one was found. */
export interface PreviousOrderHash {
  readonly hash: string;
}

/**
 * `pos.order._get_new_hash` (models/pos.py:81-93): hash with the previous
 * order's hash when a previous order exists, the empty string otherwise.
 * Finding the previous order (or writing the result) is the caller's.
 */
export function newOrderHash(
  previousOrder: PreviousOrderHash | null | undefined,
  stringToHash: string,
): string {
  return computeOrderHash(previousOrder ? previousOrder.hash : '', stringToHash);
}

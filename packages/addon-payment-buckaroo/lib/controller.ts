// Pure ports of the payment_buckaroo controller helpers
// (controllers/main.py, pinned Odoo 20 commit 67611077d3ee). HTTP routing,
// transaction search, recording and redirects stay with the caller.

/** Whether an incoming signature check would pass (payment/utils.py:248-263). */
export type SignatureCheck = 'valid' | 'missing' | 'invalid';

/** Port of `_normalize_data_keys` (controllers/main.py:70-81). */
export function normalizeDataKeys<T>(data: Readonly<Record<string, T>>): Record<string, T> {
  return Object.fromEntries(Object.entries(data).map(([key, value]) => [key.toLowerCase(), value]));
}

/**
 * The decision of `payment_utils.verify_signature` (payment/utils.py:248-263):
 * a missing received signature or a mismatch is rejected; a match is accepted.
 */
export function checkSignature(
  receivedSignature: string | null | undefined,
  expectedSignature: string | null | undefined,
): SignatureCheck {
  if (!receivedSignature) {
    return 'missing';
  }
  if (!expectedSignature || !constantTimeEqual(receivedSignature, expectedSignature)) {
    return 'invalid';
  }
  return 'valid';
}

/** Constant-time string comparison, like Odoo's `consteq`. */
function constantTimeEqual(left: string, right: string): boolean {
  const length = Math.max(left.length, right.length);
  let difference = left.length ^ right.length;
  for (let index = 0; index < length; index += 1) {
    difference |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  }
  return difference === 0;
}

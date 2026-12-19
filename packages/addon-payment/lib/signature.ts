// Transaction signature verification.
// Source: Odoo 20 addons/payment/utils.py:248-266
// (`verify_signature`).

/**
 * `consteq` (Odoo tools/misc.py:1641, Python `hmac.compare_digest`):
 * constant-time string comparison. Different lengths compare unequal
 * without comparing the contents, exactly like the Python helper.
 */
export function constantTimeEquals(left: string, right: string): boolean {
  const encoder = new TextEncoder();
  const leftBytes = encoder.encode(left);
  const rightBytes = encoder.encode(right);
  if (leftBytes.length !== rightBytes.length) return false;
  let difference = 0;
  for (let index = 0; index < leftBytes.length; index += 1) {
    difference |= leftBytes[index] ^ rightBytes[index];
  }
  return difference === 0;
}

/**
 * Check that the received signature matches the expected one.
 *
 * Odoo `verify_signature` (utils.py:248-266) raises `Forbidden` when the
 * received signature is missing, when the expected signature is missing, or
 * when they differ. The port returns the decision; the caller raises.
 */
export function verifySignature(
  receivedSignature: string | null | undefined,
  expectedSignature: string | null | undefined,
): boolean {
  if (!receivedSignature) return false;
  if (!expectedSignature) return false;
  return constantTimeEquals(receivedSignature, expectedSignature);
}

// Idempotency keys for provider API requests.
// Source: Odoo 20 addons/payment/utils.py:288-314
// (`generate_idempotency_key`).

import { createHash } from 'node:crypto';

/**
 * Generate an idempotency key for a transaction and request scope.
 *
 * Odoo `generate_idempotency_key` (utils.py:288-314): SHA-1 of the database
 * UUID, the transaction reference and the scope (empty string when absent).
 * The database UUID is a database parameter, so the caller supplies it.
 */
export function generateIdempotencyKey(
  databaseUuid: string,
  transactionReference: string,
  scope?: string | null,
): string {
  return createHash('sha1')
    .update(`${databaseUuid}${transactionReference}${scope || ''}`, 'utf8')
    .digest('hex');
}

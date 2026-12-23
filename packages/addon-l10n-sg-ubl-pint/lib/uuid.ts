// Source: odoo-old/addons/l10n_sg_ubl_pint/models/account_move.py:9-15
// (_l10n_sg_get_uuid).
//
// Odoo derives the document UUID from the database UUID and the move id with
// Python's uuid.uuid5 (SHA-1, RFC 4122 version 5) instead of storing a field.

import { createHash } from 'node:crypto';

/** Parse the forms uuid.UUID accepts: 32 hex digits, optional braces or urn:uuid: prefix. */
function uuidBytes(value: string): Buffer {
  let hex = value.trim().toLowerCase();
  if (hex.startsWith('urn:uuid:')) {
    hex = hex.slice('urn:uuid:'.length);
  }
  if (hex.startsWith('{') && hex.endsWith('}')) {
    hex = hex.slice(1, -1);
  }
  hex = hex.replaceAll('-', '');
  if (!/^[0-9a-f]{32}$/.test(hex)) {
    throw new Error('badly formed hexadecimal UUID string');
  }
  return Buffer.from(hex, 'hex');
}

/**
 * `_l10n_sg_get_uuid` (account_move.py:9-15):
 * `uuid.uuid5(namespace=uuid.UUID(dbuuid), name=str(id))`. The caller reads
 * `database.uuid` (ir.config_parameter) and passes the move id; an invalid
 * database UUID throws like uuid.UUID does.
 */
export function pintSgInvoiceUuid(databaseUuid: string, moveId: number | bigint | string): string {
  const hash = createHash('sha1')
    .update(uuidBytes(databaseUuid))
    .update(String(moveId), 'utf8')
    .digest();
  const bytes = Uint8Array.from(hash.subarray(0, 16));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x50; // version 5
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80; // RFC 4122 variant
  const hex = Buffer.from(bytes).toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// Pure port of the NAV request signing of Odoo 20 l10n_hu_edi
// (odoo-old/addons/l10n_hu_edi/models/l10n_hu_edi_connection.py:397-438).
// Request ids are random in Odoo and are an input here.

import { createHash } from 'node:crypto';

/** _calculate_password_hash (l10n_hu_edi_connection.py:422-423): SHA-512, upper-case hex. */
export function calculatePasswordHash(password: string): string {
  return createHash('sha512').update(password, 'utf8').digest('hex').toUpperCase();
}

/** _calculate_invoice_hash (l10n_hu_edi_connection.py:425-426): SHA3-512, upper-case hex. */
export function calculateInvoiceHash(value: string): string {
  return createHash('sha3-512').update(value, 'utf8').digest('hex').toUpperCase();
}

/**
 * _calculate_request_signature (l10n_hu_edi_connection.py:428-438): the SHA3-512
 * of request id + `YYYYMMDDHHMMSS` timestamp + signature key + invoice hashes.
 */
export function calculateRequestSignature(
  keySign: string,
  requestId: string,
  requestDate: Date,
  invoiceHashes: readonly string[] = [],
): string {
  const timestamp = requestDate.toISOString().slice(0, 19).replace(/[-:T]/g, '');
  return calculateInvoiceHash([requestId, timestamp, keySign, ...invoiceHashes].join(''));
}

/**
 * The `softwareId` of _get_header_values (l10n_hu_edi_connection.py:411-412):
 * the developer tax number, a dash and the module version, padded/truncated to
 * 18 characters. Odoo takes the version from the installed module manifest and
 * strips `saas~` and dots; that normalization is the caller's input here.
 */
export function navSoftwareId(moduleVersion: string): string {
  const normalized = moduleVersion.replace('saas~', '').replaceAll('.', '');
  return `BE477472701-${normalized}`.padEnd(18, '0').slice(0, 18);
}

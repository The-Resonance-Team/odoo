// Pure port of the KSeF QR link of Odoo 20's l10n_pl_edi.
//
// Sources:
//   odoo-old/addons/l10n_pl_edi/models/account_move.py:309-352
//     _l10n_pl_edi_get_qr_host (:309-313)
//     _l10n_pl_edi_get_qr_hash (:315-320)
//     _l10n_pl_edi_get_qr_xml_values (:326-341)
//     _l10n_pl_edi_generate_qr_link (:343-352)
import { createHash } from 'node:crypto';

import { findPath, parseXml } from './xml';

function bytesOf(content: Uint8Array | string): Uint8Array {
  return typeof content === 'string' ? new TextEncoder().encode(content) : content;
}

/** _l10n_pl_edi_get_qr_host (account_move.py:309-313): the test host outside 'prod'. */
export function ksefQrHost(mode: string): string {
  return `qr${mode === 'prod' ? '' : '-test'}.ksef.mf.gov.pl`;
}

/**
 * _l10n_pl_edi_get_qr_hash (account_move.py:315-320): the urlsafe base64 SHA-256
 * of the stored XML, padding stripped; empty for no content.
 */
export function ksefXmlHash(content: Uint8Array | string): string {
  const bytes = bytesOf(content);
  if (bytes.length === 0) {
    return '';
  }
  return createHash('sha256').update(bytes).digest('base64url').replace(/=+$/, '');
}

export interface KsefQrXmlValues {
  readonly sellerNip: string | null;
  /** P_1 as an ISO date string; Odoo returns a date object. */
  readonly invoiceDate: string | null;
}

/**
 * _l10n_pl_edi_get_qr_xml_values (account_move.py:326-341): the seller NIP and
 * the issue date read from the stored XML, not from the current records. An
 * empty or unreadable document yields two nulls.
 */
export function parseKsefQrXmlValues(content: Uint8Array | string): KsefQrXmlValues {
  const bytes = bytesOf(content);
  if (bytes.length === 0) {
    return { sellerNip: null, invoiceDate: null };
  }
  let root;
  try {
    root = parseXml(new TextDecoder().decode(bytes));
  } catch {
    return { sellerNip: null, invoiceDate: null };
  }
  const sellerNip = findPath(root, 'Podmiot1', 'DaneIdentyfikacyjne', 'NIP')?.text ?? null;
  const invoiceDate = findPath(root, 'Fa', 'P_1')?.text ?? null;
  return { sellerNip, invoiceDate: invoiceDate || null };
}

/** Odoo's date formatting for the link: %d-%m-%Y. Invalid dates yield null here (Odoo raises). */
export function formatKsefQrDate(isoDate: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) {
    return null;
  }
  return `${match[3]}-${match[2]}-${match[1]}`;
}

/**
 * _l10n_pl_edi_generate_qr_link (account_move.py:343-352): only for Polish
 * invoices, and only when the hash, the seller NIP and the issue date are all
 * available; otherwise the empty string.
 *
 * Gap: an unparseable P_1 makes Odoo raise; this port returns ''.
 */
export function buildKsefQrLink(input: {
  readonly countryCode: string | null;
  readonly xml: Uint8Array | string;
  readonly mode: string;
}): string {
  if (input.countryCode !== 'PL') {
    return '';
  }
  const hash = ksefXmlHash(input.xml);
  const { sellerNip, invoiceDate } = parseKsefQrXmlValues(input.xml);
  if (!hash || !sellerNip || !invoiceDate) {
    return '';
  }
  const formattedDate = formatKsefQrDate(invoiceDate);
  if (!formattedDate) {
    return '';
  }
  return `https://${ksefQrHost(input.mode)}/invoice/${sellerNip}/${formattedDate}/${hash}`;
}

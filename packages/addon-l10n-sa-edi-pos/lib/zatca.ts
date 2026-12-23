// Shared ZATCA document-state decisions.
//
// Source: odoo-old/addons/l10n_sa_edi_pos/receipt/pos_order_receipt.py:12 and
// static/src/overrides/models/pos_order.js:52-57 (Odoo 20 @ 67611077d3ee).

import type { EdiState } from './types';

/**
 * The EDI states Odoo treats as a legal document
 * (pos_order_receipt.py:12, pos_order.js:55).
 */
export const ACCEPTED_EDI_STATES = ['accepted', 'warning'] as const;

/**
 * `notLegal` getter (pos_order.js:52-57) and the `l10n_sa_not_legal` receipt
 * condition (pos_order_receipt.py:12): a document is not legal when it has no
 * QR code or when its EDI state is neither accepted nor accepted with
 * warnings. An unset state (`False` in Odoo) is not legal.
 */
export function isNotLegal(qrCodeStr: string | null | undefined, ediState: EdiState): boolean {
  return (
    !qrCodeStr ||
    !(ACCEPTED_EDI_STATES as readonly (string | null | undefined)[]).includes(ediState)
  );
}

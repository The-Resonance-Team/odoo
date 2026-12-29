// Pure port of the account.move type predicates account_payment_interco calls.
// Source: odoo-old/addons/account/models/account_move.py (Odoo 20 @ 67611077d3ee).

const SALE_TYPES = ['out_invoice', 'out_refund'];
const PURCHASE_TYPES = ['in_invoice', 'in_refund'];
const INBOUND_TYPES = ['out_invoice', 'in_refund', 'out_receipt'];
const OUTBOUND_TYPES = ['in_invoice', 'out_refund', 'in_receipt'];

/** `account.move.is_sale_document` (account_move.py:7400-7401). */
export function isSaleDocumentType(moveType: string): boolean {
  return SALE_TYPES.includes(moveType);
}

/** `account.move.is_purchase_document` (account_move.py:7410-7411). */
export function isPurchaseDocumentType(moveType: string): boolean {
  return PURCHASE_TYPES.includes(moveType);
}

/** `account.move.is_invoice` (account_move.py:7387-7388); receipts are not invoices. */
export function isInvoiceMoveType(moveType: string): boolean {
  return isSaleDocumentType(moveType) || isPurchaseDocumentType(moveType);
}

/** `account.move.is_inbound` (account_move.py:7414-7415), receipts included. */
export function isInboundMoveType(moveType: string): boolean {
  return INBOUND_TYPES.includes(moveType);
}

/** `account.move.is_outbound` (account_move.py:7421-7422), receipts included. */
export function isOutboundMoveType(moveType: string): boolean {
  return OUTBOUND_TYPES.includes(moveType);
}

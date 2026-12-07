// Pure port of Odoo 20 account.move document-type predicates.
// Source: odoo-old/addons/account/models/account_move.py:7387-7444, 1196-1203.

const SALE_TYPES = ['out_invoice', 'out_refund'] as const;
const PURCHASE_TYPES = ['in_invoice', 'in_refund'] as const;
const INBOUND_TYPES = ['out_invoice', 'in_refund'] as const;
const OUTBOUND_TYPES = ['in_invoice', 'out_refund'] as const;

function inTypes(
  moveType: string,
  types: readonly string[],
  includeReceipts: boolean,
  receiptType: string,
): boolean {
  return types.includes(moveType) || (includeReceipts && moveType === receiptType);
}

/** get_sale_types / is_sale_document (account_move.py:7394-7404). */
export function isSaleDocument(moveType: string, includeReceipts = false): boolean {
  return inTypes(moveType, SALE_TYPES, includeReceipts, 'out_receipt');
}

/** get_purchase_types / is_purchase_document (account_move.py:7400-7411). */
export function isPurchaseDocument(moveType: string, includeReceipts = false): boolean {
  return inTypes(moveType, PURCHASE_TYPES, includeReceipts, 'in_receipt');
}

/** is_invoice (account_move.py:7387-7388). */
export function isInvoice(moveType: string, includeReceipts = false): boolean {
  return isSaleDocument(moveType, includeReceipts) || isPurchaseDocument(moveType, includeReceipts);
}

/** is_refund (account_move.py:7424-7425). */
export function isRefund(moveType: string): boolean {
  return moveType === 'out_refund' || moveType === 'in_refund';
}

/** is_outbound (account_move.py:7416-7422), include_receipts defaults to True. */
export function isOutbound(moveType: string, includeReceipts = true): boolean {
  return inTypes(moveType, OUTBOUND_TYPES, includeReceipts, 'in_receipt');
}

/** is_inbound (account_move.py:7410-7418), include_receipts defaults to True. */
export function isInbound(moveType: string, includeReceipts = true): boolean {
  return inTypes(moveType, INBOUND_TYPES, includeReceipts, 'out_receipt');
}

/**
 * _compute_direction_sign (account_move.py:1196-1203): 1 for an entry or an
 * outbound document, -1 otherwise.
 */
export function computeDirectionSign(moveType: string): number {
  return moveType === 'entry' || isOutbound(moveType) ? 1 : -1;
}

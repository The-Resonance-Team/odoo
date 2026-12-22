/**
 * Move-type decisions.
 * Source: account/models/account_move.py:7387-7425.
 */
import type { SiiMoveType } from './types';

export function isSaleDocument(moveType: SiiMoveType, includeReceipts = false): boolean {
  return (
    moveType === 'out_invoice' ||
    moveType === 'out_refund' ||
    (includeReceipts && moveType === 'out_receipt')
  );
}

export function isPurchaseDocument(moveType: SiiMoveType, includeReceipts = false): boolean {
  return (
    moveType === 'in_invoice' ||
    moveType === 'in_refund' ||
    (includeReceipts && moveType === 'in_receipt')
  );
}

export function isInvoice(moveType: SiiMoveType, includeReceipts = false): boolean {
  return isSaleDocument(moveType, includeReceipts) || isPurchaseDocument(moveType, includeReceipts);
}

export function isRefund(moveType: SiiMoveType): boolean {
  return moveType === 'out_refund' || moveType === 'in_refund';
}

/**
 * Odoo's `is_outbound` (account_move.py:7417-7422): `in_invoice`,
 * `out_refund` and (by default) `in_receipt` - the moves whose payment goes
 * out, not "the moves of a customer".
 */
export function isOutbound(moveType: SiiMoveType, includeReceipts = true): boolean {
  return (
    moveType === 'in_invoice' ||
    moveType === 'out_refund' ||
    (includeReceipts && moveType === 'in_receipt')
  );
}

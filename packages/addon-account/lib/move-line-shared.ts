// Small shared helpers of the account.move.line compute ports. Private to the
// package: they reproduce Python semantics the computes rely on.

import type { OpaqueId } from '@odoo/pkg-tax';

/** Python truthiness of a record id: an empty recordset is False. */
export function isFalsyId(id: OpaqueId | null | undefined): id is null | undefined {
  return id === null || id === undefined || id === 0 || id === '';
}

/** Python `a or b or ...` for ids. */
export function firstTruthyId(...ids: readonly (OpaqueId | null | undefined)[]): OpaqueId | null {
  for (const id of ids) {
    if (!isFalsyId(id)) return id;
  }
  return null;
}

const SALE_TYPES = ['out_invoice', 'out_refund'] as const;
const PURCHASE_TYPES = ['in_invoice', 'in_refund'] as const;

/** is_sale_document (account_move.py:7400-7404). */
export function isSaleDocument(moveType: string, includeReceipts: boolean): boolean {
  return (
    (SALE_TYPES as readonly string[]).includes(moveType) ||
    (includeReceipts && moveType === 'out_receipt')
  );
}

/** is_purchase_document (account_move.py:7407-7411). */
export function isPurchaseDocument(moveType: string, includeReceipts: boolean): boolean {
  return (
    (PURCHASE_TYPES as readonly string[]).includes(moveType) ||
    (includeReceipts && moveType === 'in_receipt')
  );
}

/** is_invoice (account_move.py:7387-7388). */
export function isInvoice(moveType: string, includeReceipts: boolean): boolean {
  return isSaleDocument(moveType, includeReceipts) || isPurchaseDocument(moveType, includeReceipts);
}

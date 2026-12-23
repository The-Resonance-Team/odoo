// Pure consolidated-document decisions for PoS MyInvois documents.
// Source: odoo-old/addons/l10n_my_edi_pos/models/myinvois_document_pos.py
// Recordsets and the XML pipeline stay in the caller.

import { isRefundDocument } from '@odoo/addon-l10n-my-edi';

/**
 * `_is_consolidated_invoice` (myinvois_document_pos.py:136-146): any document
 * linked to a PoS order is consolidated, even with a single order, on top of
 * the base decision.
 */
export function isPosConsolidatedInvoice(base: boolean, posOrderCount: number): boolean {
  return base || posOrderCount > 0;
}

/**
 * `_is_consolidated_invoice_refund` (myinvois_document_pos.py:148-157): a
 * refund of a PoS-linked invoice is consolidated when the first linked order
 * has a refunded order with an active consolidated invoice. Odoo replaces the
 * base result in that branch instead of OR-ing it.
 */
export function isPosConsolidatedInvoiceRefund(input: {
  readonly base: boolean;
  readonly invoiceIds: readonly number[];
  readonly invoiceIsRefund: boolean;
  readonly invoicePosOrderCount: number;
  /** The active consolidated invoice(s) of the refunded order. */
  readonly refundedOrderActiveConsolidatedInvoice: readonly unknown[];
}): boolean {
  const isRefund = isRefundDocument({
    invoiceIds: input.invoiceIds,
    invoiceIsRefund: input.invoiceIsRefund,
  });
  if (isRefund && input.invoicePosOrderCount > 0) {
    return input.refundedOrderActiveConsolidatedInvoice.length > 0;
  }
  return input.base;
}

/**
 * `_base_line_should_be_negated` (myinvois_document_pos.py:249-255): a PoS
 * order line base line is negated when it is a refund, so that a merged refund
 * reduces the line it is merged with. Other records keep the base decision.
 */
export function baseLineShouldBeNegated(input: {
  readonly recordModel?: string | null;
  readonly isRefund?: boolean;
  readonly baseValue: boolean;
}): boolean {
  if (input.recordModel === 'pos.order.line') {
    return Boolean(input.isRefund);
  }
  return input.baseValue;
}

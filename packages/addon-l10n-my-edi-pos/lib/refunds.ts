// Pure refund and invoicing guards for PoS orders.
// Source: odoo-old/addons/l10n_my_edi_pos/models/pos_order.py and
// odoo-old/addons/l10n_my_edi_pos/models/account_edi_xml_ubl_my.py
// The ORM's create/write, the invoice generation and the proxy send stay in
// the caller; these helpers return Odoo's raised messages instead of raising.

import type { MyInvoisState, MyInvoisDocumentRef, RefundDetails } from '@odoo/addon-l10n-my-edi';

import { isSubmittedState } from './pos-order';

export const MUST_INVOICE_REFUND_MESSAGE =
  'You must invoice a refund for an order that has been submitted to MyInvois.';
export const CANNOT_INVOICE_REFUND_MESSAGE =
  'You cannot invoice a refund for an order that has not been submitted to MyInvois yet.';
export const CONSOLIDATED_ORDER_INVOICE_MESSAGE =
  'This order has been included in a consolidated invoice and cannot be invoiced separately.';
export const MISSING_IDENTIFICATION_MESSAGE =
  'You must set the identification information on the commercial partner.';
export const MISSING_TIN_MESSAGE = 'You must set a TIN number on the commercial partner.';

export interface RefundedOrderSnapshot {
  readonly isSinglyInvoiced: boolean;
  readonly accountMoveState?: MyInvoisState | null;
  readonly activeConsolidatedInvoice?: {
    readonly id: number;
    readonly state?: MyInvoisState | null;
  } | null;
}

export interface ProcessOrderRefundDecision {
  /** Odoo's UserError message, or null when the order may be processed. */
  readonly error: string | null;
  /** The consolidated invoice the refund gets linked to when it is not invoiced. */
  readonly consolidatedInvoiceId: number | null;
}

/**
 * `_process_order` (pos_order.py:53-90): when the company uses MyInvois EDI
 * and the order has refund lines, the refund must be invoiced exactly when the
 * refunded order was already submitted - either singly (its move is
 * in-progress, valid or rejected) or through its active consolidated invoice.
 * A refund of a not-yet-sent consolidated invoice is linked to it instead.
 * Odoo raises on the first failing refunded order.
 */
export function processOrderRefundDecision(input: {
  readonly ediEnabled: boolean;
  readonly toInvoice: boolean;
  readonly refundedOrders: readonly RefundedOrderSnapshot[];
}): ProcessOrderRefundDecision {
  if (!input.ediEnabled || input.refundedOrders.length === 0) {
    return { error: null, consolidatedInvoiceId: null };
  }

  let consolidatedInvoiceId: number | null = null;
  for (const refundedOrder of input.refundedOrders) {
    const activeInvoice = refundedOrder.activeConsolidatedInvoice ?? null;
    const submitted =
      (refundedOrder.isSinglyInvoiced && isSubmittedState(refundedOrder.accountMoveState)) ||
      (activeInvoice !== null && isSubmittedState(activeInvoice.state));

    if (submitted && !input.toInvoice) {
      return { error: MUST_INVOICE_REFUND_MESSAGE, consolidatedInvoiceId };
    }
    if (!submitted && input.toInvoice) {
      return { error: CANNOT_INVOICE_REFUND_MESSAGE, consolidatedInvoiceId };
    }
    if (activeInvoice && !input.toInvoice) {
      consolidatedInvoiceId = activeInvoice.id;
    }
  }
  return { error: null, consolidatedInvoiceId };
}

export interface PosInvoiceCheckOrder {
  readonly activeConsolidatedInvoice?: { readonly id: number } | null;
  readonly refundedOrderActiveConsolidatedInvoice?: {
    readonly state?: MyInvoisState | null;
  } | null;
  readonly partner: {
    readonly identificationType?: string | null;
    readonly identificationNumber?: string | null;
    /** `partner._l10n_my_edi_get_tin_for_myinvois()`. */
    readonly tin?: string | null;
  };
}

/**
 * `_generate_pos_order_invoice` (pos_order.py:92-130): an order already in a
 * consolidated invoice cannot be invoiced separately. Unless the order
 * refunds an already-submitted consolidated invoice (whose XML customer is
 * fixed), the commercial partner needs an identification type and number and
 * a TIN. Returns the first raised message, or null.
 */
export function posOrderInvoiceError(orders: readonly PosInvoiceCheckOrder[]): string | null {
  for (const order of orders) {
    if (order.activeConsolidatedInvoice) {
      return CONSOLIDATED_ORDER_INVOICE_MESSAGE;
    }
    const refundedInvoice = order.refundedOrderActiveConsolidatedInvoice ?? null;
    const refundingConsolidated =
      refundedInvoice !== null && isSubmittedState(refundedInvoice.state);
    if (!refundingConsolidated) {
      if (!order.partner.identificationType || !order.partner.identificationNumber) {
        return MISSING_IDENTIFICATION_MESSAGE;
      }
      if (!order.partner.tin) {
        return MISSING_TIN_MESSAGE;
      }
    }
  }
  return null;
}

/**
 * `_l10n_my_edi_get_refund_details` (account_edi_xml_ubl_my.py:41-58): a
 * document linked to PoS orders is a refund and points at the active
 * consolidated invoice of the refunded order (empty when there is none).
 * Documents without PoS orders keep the base decision.
 */
export function posRefundDetails(input: {
  readonly invoicePosOrderCount: number;
  readonly refundedOrderActiveConsolidatedInvoice: readonly MyInvoisDocumentRef[];
  readonly base: RefundDetails;
}): RefundDetails {
  if (input.invoicePosOrderCount === 0) {
    return input.base;
  }
  return { isRefund: true, refundedDocuments: input.refundedOrderActiveConsolidatedInvoice };
}

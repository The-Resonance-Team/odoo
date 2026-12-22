// POS order validation and the invoice-generation plan under Veri*Factu.
import { lastDocument } from './documents';
import type { RefundReason, VerifactuDocumentLike, VerifactuPosState } from './types';

/** Python `str(float)` for the values used in Odoo's error message: `400.0`, `1234.56`. */
function odooFloat(value: number): string {
  return Number.isInteger(value) ? `${value}.0` : String(value);
}

/** The flags `_process_saved_order` reads on a POS order (pos_order.py:204-219). */
export interface SavedOrderCheckInput {
  readonly verifactuRequired: boolean;
  readonly toInvoice: boolean;
  readonly amountTotal: number;
  readonly simplifiedInvoiceLimit: number;
  readonly refundedOrder: boolean;
  readonly refundReason: RefundReason | null;
  readonly partnerId: string | null;
  readonly simplifiedPartnerId: string | null;
}

/**
 * `_process_saved_order` checks (l10n_es_edi_verifactu_pos/models/pos_order.py:204-219), in
 * Odoo's order: a non-invoiced order above the simplified invoice limit, a refund without
 * reason, and a refund with a reason other than R5 without an identified partner. Odoo
 * raises the first `UserError`; the port returns that message, or `null`.
 */
export function savedOrderError(input: SavedOrderCheckInput): string | null {
  if (!input.verifactuRequired) return null;
  if (!input.toInvoice && input.amountTotal > input.simplifiedInvoiceLimit) {
    return `The order needs to be invoiced since its total amount is above ${odooFloat(input.simplifiedInvoiceLimit)}€.`;
  }
  if (input.refundedOrder) {
    if (!input.refundReason) return 'You have to specify a refund reason.';
    const partnerSpecified =
      Boolean(input.partnerId) && input.partnerId !== input.simplifiedPartnerId;
    if (!partnerSpecified && input.refundReason !== 'R5') {
      return 'A partner has to be specified for the selected Veri*Factu Refund Reason.';
    }
  }
  return null;
}

/** `_prepare_invoice_vals` override result (l10n_es_edi_verifactu_pos/models/pos_order.py:265-276). */
export type PrepareInvoiceValsResult =
  | { readonly error: string }
  | { readonly invoiceType: string };

/**
 * `_prepare_invoice_vals` (l10n_es_edi_verifactu_pos/models/pos_order.py:265-276): nothing
 * without Veri*Factu (`null`), a consolidation error for several orders, otherwise the
 * refund reason or an explicit F1. Odoo mutates and returns the super values; the port
 * returns only the keys the override sets.
 */
export function prepareInvoiceVals(input: {
  readonly verifactuRequired: boolean;
  readonly orderCount: number;
  readonly refundReason: RefundReason | null;
}): PrepareInvoiceValsResult | null {
  if (!input.verifactuRequired) return null;
  if (input.orderCount > 1) {
    return {
      error: 'With Veri*Factu enabled, POS orders cannot be consolidated into one invoice.',
    };
  }
  return { invoiceType: input.refundReason ?? 'F1' };
}

/** The post-invoice actions of `_generate_pos_order_invoice` (pos_order.py:229-263). */
export interface InvoiceGenerationPlan {
  readonly error: string | null;
  readonly createCancellation: boolean;
  readonly reassertInvoiceType: RefundReason | null;
  readonly createInvoiceDocuments: boolean;
  readonly triggerNextBatch: boolean;
}

/**
 * `_generate_pos_order_invoice` override (l10n_es_edi_verifactu_pos/models/pos_order.py:229-263),
 * evaluated on the order after `super()` created the invoice: a waiting document blocks the
 * invoice, an accepted/registered order document is cancelled, the refund reason is
 * reasserted on the invoice, and the invoice's own document is created when missing.
 * Odoo raises the waiting error; the port returns it in the plan.
 */
export function invoiceGenerationPlan(input: {
  readonly verifactuRequired: boolean;
  readonly waitingDocuments: boolean;
  readonly verifactuState: VerifactuPosState | null;
  readonly refundedOrder: boolean;
  readonly refundReason: RefundReason | null;
  readonly invoice: { readonly required: boolean; readonly hasDocuments: boolean } | null;
}): InvoiceGenerationPlan {
  const empty: InvoiceGenerationPlan = {
    error: null,
    createCancellation: false,
    reassertInvoiceType: null,
    createInvoiceDocuments: false,
    triggerNextBatch: false,
  };
  if (!input.verifactuRequired) return empty;
  if (input.waitingDocuments) {
    return {
      ...empty,
      error:
        'The order can not be invoiced. It is waiting to send a Veri*Factu record to the AEAT already.',
    };
  }
  const createCancellation =
    input.verifactuState === 'accepted' || input.verifactuState === 'registered_with_errors';
  const reassertInvoiceType = input.refundedOrder && input.refundReason ? input.refundReason : null;
  const createInvoiceDocuments = Boolean(input.invoice?.required && !input.invoice.hasDocuments);
  return {
    error: null,
    createCancellation,
    reassertInvoiceType,
    createInvoiceDocuments,
    triggerNextBatch: createCancellation || createInvoiceDocuments,
  };
}

/**
 * `action_pos_order_paid` override (l10n_es_edi_verifactu_pos/models/pos_order.py:221-227):
 * after the payment, a Veri*Factu order that is not invoiced marks a document for the next
 * batch. Returns whether the caller should do that.
 */
export function marksAfterPayment(input: {
  readonly verifactuRequired: boolean;
  readonly toInvoice: boolean;
}): boolean {
  return input.verifactuRequired && !input.toInvoice;
}

/**
 * `_update_sequence_number` override (l10n_es_edi_verifactu_pos/models/pos_order.py:286-289):
 * the sequence number is kept for Spanish Veri*Factu orders that will be invoiced, and the
 * super behavior is allowed otherwise.
 */
export function sequenceNumberAllowed(input: {
  readonly verifactuRequired: boolean;
  readonly toInvoice: boolean;
}): boolean {
  return !input.verifactuRequired || !input.toInvoice;
}

/**
 * `_l10n_es_edi_verifactu_get_record_values` extension on `account.move`
 * (l10n_es_edi_verifactu_pos/models/account_move.py:7-17): without a reversed entry the
 * refunded POS order's last submission document is the refunded document, and the last
 * submission of the invoiced POS order tells whether it was a simplified invoice
 * (`TipoFactura` `F2`). Keys are absent when Odoo would not set them.
 */
export function invoiceVerifactuValues<T extends VerifactuDocumentLike>(input: {
  readonly hasReversedEntry: boolean;
  readonly refundedOrderDocuments: readonly T[] | null;
  readonly posDocuments: readonly T[];
}): { readonly refundedDocument?: T | null; readonly wasSimplifiedInvoice?: boolean } {
  const values: { refundedDocument?: T | null; wasSimplifiedInvoice?: boolean } = {};
  if (!input.hasReversedEntry && input.refundedOrderDocuments) {
    values.refundedDocument = lastDocument(input.refundedOrderDocuments, 'submission');
  }
  const document = lastDocument(input.posDocuments, 'submission');
  if (document) {
    values.wasSimplifiedInvoice = document.invoiceType === 'F2';
  }
  return values;
}

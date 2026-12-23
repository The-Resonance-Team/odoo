// POS payment-validation and checkout decisions for Saudi e-invoicing.
//
// Source: odoo-old/addons/l10n_sa_edi_pos/static/src/app/utils/
// order_payment_validation.js:7-72, static/src/overrides/models/pos_store.js:4-13
// and static/src/overrides/components/invoice_button/invoice_button.js:4-21
// (Odoo 20 @ 67611077d3ee). Dialogs, RPC calls and writes stay in the caller:
// these functions decide the flags, messages and values the patches set.

import type { Id } from './types';

/**
 * `shouldDownloadInvoice` (order_payment_validation.js:8-16): a Saudi order
 * never downloads the invoice automatically, because the PDF is deferred and
 * would be a proforma. Without an order, or for another company, the base
 * answer is kept.
 */
export function shouldDownloadInvoice(input: {
  readonly hasOrder: boolean;
  readonly isSaCompany: boolean;
  readonly baseValue: boolean;
}): boolean {
  if (input.hasOrder && input.isSaCompany) {
    return false;
  }
  return input.baseValue;
}

/** The English source of the dialog title used twice in `finalizeValidation`. */
export const ZATCA_VALIDATION_ERROR_TITLE = 'ZATCA Validation Error';

/** One confirmation dialog the validation flow opens. */
export interface ValidationDialog {
  readonly title: string;
  readonly body: string;
}

/** Inputs of `finalizeValidation` (order_payment_validation.js:17-57). */
export interface FinalizeValidationInput {
  /** `order.isInvoiceMandatoryForSA()`. */
  readonly invoiceMandatory: boolean;
  /** `order.finalized`. */
  readonly finalized: boolean;
  /** `order.l10n_sa_invoice_edi_state`. */
  readonly ediState: string | null | undefined;
  /** `order.pos_reference`. */
  readonly posReference: string;
  /** `order.raw.account_move`, the linked invoice id. */
  readonly accountMoveId: Id | null | undefined;
  /** `order.l10n_sa_alerts`. */
  readonly alerts: readonly { readonly message: string }[];
}

/** The dialogs `finalizeValidation` would open, and whether it runs at all. */
export interface FinalizeValidationPlan {
  readonly applies: boolean;
  readonly ediError: ValidationDialog | null;
  readonly alerts: ValidationDialog | null;
}

/** EDI states that open the error dialog (order_payment_validation.js:28). */
export const EDI_ERROR_STATES = ['rejected', 'error', 'unknown'] as const;

/**
 * `finalizeValidation` (order_payment_validation.js:17-57): only an
 * invoice-mandatory order that is finalized is checked. A rejected, errored
 * or unknown EDI state opens a "ZATCA Validation Error" dialog pointing at the
 * invoice link when an account move exists, or at the backend path with the
 * POS reference otherwise. Any loaded alert opens a second dialog with one
 * "- message" line per alert. Translations (`_t`) are not ported: the English
 * source strings are returned.
 */
export function finalizeValidationPlan(input: FinalizeValidationInput): FinalizeValidationPlan {
  const applies = input.invoiceMandatory && input.finalized;
  if (!applies) {
    return { applies: false, ediError: null, alerts: null };
  }

  let ediError: ValidationDialog | null = null;
  if ((EDI_ERROR_STATES as readonly (string | null | undefined)[]).includes(input.ediState)) {
    const errorInfo = input.accountMoveId
      ? `<a target="_blank" href="/odoo/customer-invoices/${input.accountMoveId}" class="text-info fw-bolder">Invoice</a>`
      : `${input.posReference} by going to Backend > Orders > Invoice`;
    ediError = {
      title: ZATCA_VALIDATION_ERROR_TITLE,
      body:
        'The Receipt and Invoice generated here are not valid documents as there is ' +
        'an error in their processing. You need to resolve the errors first in ' +
        `${errorInfo}. Upon Successful submission, you can reprint the Invoice and the Receipt.`,
    };
  }

  const alerts = input.alerts.length
    ? {
        title: ZATCA_VALIDATION_ERROR_TITLE,
        body: input.alerts.map((alert) => '- ' + alert.message).join('\n'),
      }
    : null;

  return { applies: true, ediError, alerts };
}

/** The settlement alert texts (order_payment_validation.js:59-72). */
export const SETTLEMENT_ERROR_TITLE = 'Settlement Error';
export const SETTLEMENT_ERROR_BODY =
  'Please remove the new order lines from the order to proceed with the settlement.';

/** The settlement guard's result. */
export interface SettlementValidationPlan {
  /** The method returns before calling `super()`. */
  readonly blocked: boolean;
  readonly dialog: ValidationDialog | null;
}

/**
 * `validateOrder` (order_payment_validation.js:59-72): when some lines of the
 * order are settlement lines and some are not, an alert asks the cashier to
 * remove the new lines first. `settleLines[i]` is `line.isAnySettleLine?.()`:
 * undefined when pos_settle_due is not installed, so those lines never count.
 */
export function settlementValidationPlan(
  settleLines: readonly (boolean | undefined)[],
): SettlementValidationPlan {
  const settleLineCount = settleLines.filter(Boolean).length;
  if (settleLineCount && settleLineCount !== settleLines.length) {
    return {
      blocked: true,
      dialog: { title: SETTLEMENT_ERROR_TITLE, body: SETTLEMENT_ERROR_BODY },
    };
  }
  return { blocked: false, dialog: null };
}

/**
 * `getSyncAllOrdersContext` (pos_store.js:5-13): for a Saudi company the
 * checkout context defers PDF generation (`generate_pdf = false`) so the
 * cashier is not blocked on wkhtmltopdf; ZATCA EDI still runs synchronously on
 * the server. Returns a copy and leaves the base context untouched.
 */
export function syncAllOrdersContext(
  baseContext: Readonly<Record<string, unknown>>,
  companyCountryCode: string | null | undefined,
): Record<string, unknown> {
  const context = { ...baseContext };
  if (companyCountryCode === 'SA') {
    context.generate_pdf = false;
  }
  return context;
}

/** The decisions of `_downloadInvoice` (invoice_button.js:4-21). */
export interface InvoiceDownloadPlan {
  /** The order data is read from the server before downloading. */
  readonly readOrder: boolean;
  /** `account.move.l10n_sa_pos_ensure_invoice_pdf` is called with the move id. */
  readonly ensureInvoicePdf: boolean;
}

/**
 * `_downloadInvoice` (invoice_button.js:4-21): for a Saudi company the POS
 * reads the order and, when it has an account move, asks the server to
 * generate the deferred invoice PDF before downloading it. The read and the
 * RPC are out of scope; `accountMoveId` is the id read from the order.
 */
export function invoiceDownloadPlan(input: {
  readonly isSaCompany: boolean;
  readonly accountMoveId: Id | null | undefined;
}): InvoiceDownloadPlan {
  return {
    readOrder: input.isSaCompany,
    ensureInvoicePdf: input.isSaCompany && Boolean(input.accountMoveId),
  };
}

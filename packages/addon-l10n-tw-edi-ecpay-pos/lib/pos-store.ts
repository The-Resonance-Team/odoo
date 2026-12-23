/**
 * POS store handling of the uniform-invoice RPC result.
 *
 * l10n_tw_edi_ecpay_pos/static/src/app/services/pos_store.js:9-66. The RPC,
 * the alert/log dialogs and the order writes stay with the caller.
 */

/** The /GetIssue-derived JSON the POS receives (pos_order.py:151-166). */
export interface UniformInvoiceStoreResponse {
  readonly ecpay_error?: string | false | null;
  readonly invoice_month?: string | false;
  readonly iis_number?: string | false;
  readonly iis_create_date?: string | false;
  readonly iis_random_number?: string | false;
  readonly iis_tax_amount?: number;
  readonly l10n_tw_edi_invoice_amount?: number;
  readonly iis_identifier?: string | null;
  readonly l10n_tw_edi_carrier_type?: string | false;
  readonly l10n_tw_edi_carrier_number?: string | false;
  readonly iis_category?: string | null;
  readonly l10n_tw_edi_ecpay_seller_identifier?: string | false;
  readonly pos_barcode?: string | false;
  readonly qrcode_left?: string;
  readonly qrcode_right?: string;
}

/** The values `_getUniformInvoiceData` assigns on the order (pos_store.js:38-52). */
export interface PosStoreInvoiceValues {
  readonly invoice_month?: string | false;
  readonly iis_number?: string | false;
  readonly iis_create_date?: string | false;
  readonly iis_random_number?: string | false;
  readonly iis_tax_amount?: number;
  readonly l10n_tw_edi_invoice_amount?: number;
  readonly iis_identifier?: string | null;
  readonly l10n_tw_edi_carrier_type?: string | false;
  readonly l10n_tw_edi_carrier_number?: string | false;
  readonly iis_category?: string | null;
  readonly l10n_tw_edi_ecpay_seller_identifier?: string | false;
  readonly pos_barcode?: string | false;
  readonly qrcode_left?: string;
  readonly qrcode_right?: string;
}

export type PosStoreInvoicePlan =
  | { readonly kind: 'ignore' }
  | {
      readonly kind: 'error';
      /** Assigned to `order.ecpay_error`. */
      readonly ecpayError: string;
      /** The alert body when `options.throw` is set, else null. */
      readonly alertBody: string | null;
      /** The console message when `options.throw` is not set, else null. */
      readonly logMessage: string | null;
    }
  | { readonly kind: 'apply'; readonly values: PosStoreInvoiceValues };

export interface PosStoreInvoiceInput {
  readonly uniformInvoice: UniformInvoiceStoreResponse | null | undefined;
  /** `order.is_singly_invoiced`. */
  readonly isSinglyInvoiced: boolean;
  /** `options.throw`. */
  readonly throwError: boolean;
}

/** pos_store.js:24-26 and :32: the shown and logged upload error. */
export const ECPAY_UPLOAD_ERROR_MESSAGE =
  'Unable to upload the e-invoice due to `Error`. Please make necessary changes and submit the invoice again.';

/**
 * pos_store.js:10-53 `_getUniformInvoiceData`: no response changes nothing;
 * an `ecpay_error` on a singly invoiced order is kept on the order and either
 * alerted (HTML stripped) or logged; otherwise the invoice values are copied.
 * The unit test "ECPay error of an invoiced order is kept on the order"
 * covers the error branch.
 */
export function posStoreInvoicePlan(input: PosStoreInvoiceInput): PosStoreInvoicePlan {
  const invoice = input.uniformInvoice;
  if (!invoice) {
    return { kind: 'ignore' };
  }
  if (invoice.ecpay_error && input.isSinglyInvoiced) {
    return {
      kind: 'error',
      ecpayError: invoice.ecpay_error,
      alertBody: input.throwError
        ? `\n ${ECPAY_UPLOAD_ERROR_MESSAGE}` + invoice.ecpay_error.replace(/<[^>]*>/g, '')
        : null,
      logMessage: input.throwError ? null : ECPAY_UPLOAD_ERROR_MESSAGE,
    };
  }
  return {
    kind: 'apply',
    values: {
      invoice_month: invoice.invoice_month,
      iis_number: invoice.iis_number,
      iis_create_date: invoice.iis_create_date,
      iis_random_number: invoice.iis_random_number,
      iis_tax_amount: invoice.iis_tax_amount,
      l10n_tw_edi_invoice_amount: invoice.l10n_tw_edi_invoice_amount,
      iis_identifier: invoice.iis_identifier,
      l10n_tw_edi_carrier_type: invoice.l10n_tw_edi_carrier_type,
      l10n_tw_edi_carrier_number: invoice.l10n_tw_edi_carrier_number,
      iis_category: invoice.iis_category,
      l10n_tw_edi_ecpay_seller_identifier: invoice.l10n_tw_edi_ecpay_seller_identifier,
      pos_barcode: invoice.pos_barcode,
      qrcode_left: invoice.qrcode_left,
      qrcode_right: invoice.qrcode_right,
    },
  };
}

/**
 * pos_store.js:56-66 `syncAllOrders`: only orders whose `isPrintEcpayInvoice`
 * is truthy fetch the uniform invoice. The RPC loop is the caller's.
 */
export function ordersNeedingUniformInvoice<T extends { readonly isPrintEcpayInvoice?: boolean }>(
  orders: readonly T[],
): T[] {
  return orders.filter((order) => Boolean(order?.isPrintEcpayInvoice));
}

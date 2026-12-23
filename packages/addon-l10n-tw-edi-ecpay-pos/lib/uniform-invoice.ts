/**
 * ECPay uniform-invoice response mapping.
 *
 * l10n_tw_edi_ecpay_pos/models/pos_order.py:101-167. The ECPay HTTP client,
 * the ORM write and the QR PNG encoding stay with the caller: these
 * functions build the API call values and map a response to the order fields
 * and to the JSON returned to the POS.
 *
 * Odoo's `dict.get` returns None for an absent key; the values below are the
 * ones the ORM would store (Char/datetime None becomes False, Float None
 * becomes 0), so the returned JSON matches what Odoo reads back after
 * `self.write`. Storage itself is out of scope.
 */

import { invoiceMonth } from './invoice-month';
import { transferTime } from './time';

/** The subset of the /GetIssue response `l10n_tw_edi_get_uniform_invoice` reads. */
export interface EcpayUniformInvoiceResponse {
  readonly RtnCode?: number | string | null;
  readonly RtnMsg?: string | null;
  readonly IIS_Create_Date?: string | null;
  readonly IIS_Number?: string | null;
  readonly IIS_Random_Number?: string | null;
  readonly IIS_Sales_Amount?: number | null;
  readonly IIS_Tax_Amount?: number | null;
  readonly IIS_Carrier_Num?: string | false | null;
  readonly IIS_Carrier_Type?: string | false | null;
  readonly PosBarCode?: string | false | null;
  readonly QRCode_Left?: string | null;
  readonly QRCode_Right?: string | null;
  readonly IIS_Identifier?: string | null;
  readonly IIS_Category?: string | null;
}

export interface UniformInvoiceCallInput {
  /** `company.sudo().l10n_tw_edi_ecpay_merchant_id`. */
  readonly merchantId: string | false;
  /** `invoice.l10n_tw_edi_related_number`. */
  readonly relateNumber: string | false;
  /** `invoice.l10n_tw_edi_is_b2b`. */
  readonly isB2b: boolean;
}

export interface UniformInvoiceCall {
  readonly endpoint: '/GetIssue';
  readonly payload: { readonly MerchantID: string | false; readonly RelateNumber: string | false };
  readonly isB2b: boolean;
}

/** pos_order.py:114-119: the endpoint, the request body and the B2B flag. */
export function uniformInvoiceCall(input: UniformInvoiceCallInput): UniformInvoiceCall {
  return {
    endpoint: '/GetIssue',
    payload: { MerchantID: input.merchantId, RelateNumber: input.relateNumber },
    isB2b: input.isB2b,
  };
}

/** The values pos_order.py:135-149 writes on the order. */
export interface UniformInvoiceValues {
  readonly invoice_month: string | false;
  readonly iis_number: string | false;
  readonly iis_create_date: string | false;
  readonly iis_random_number: string | false;
  readonly l10n_tw_edi_invoice_amount: number;
  readonly iis_tax_amount: number;
  readonly l10n_tw_edi_ecpay_seller_identifier: string | false;
  readonly l10n_tw_edi_carrier_number: string | false;
  readonly l10n_tw_edi_carrier_type: string | false;
  readonly pos_barcode: string | false;
  readonly qrcode_left: string;
  readonly qrcode_right: string;
}

/** The JSON pos_order.py:151-166 returns to the POS. */
export interface UniformInvoiceJsonResponse {
  readonly invoice_month: string | false;
  readonly iis_number: string | false;
  readonly iis_create_date: string | false;
  readonly iis_random_number: string | false;
  readonly iis_tax_amount: number;
  readonly l10n_tw_edi_invoice_amount: number;
  readonly iis_identifier: string | null;
  readonly l10n_tw_edi_carrier_type: string | false;
  readonly l10n_tw_edi_carrier_number: string | false;
  readonly iis_category: string | null;
  readonly l10n_tw_edi_ecpay_seller_identifier: string | false;
  readonly pos_barcode: string | false;
  readonly qrcode_left: string;
  readonly qrcode_right: string;
}

export type UniformInvoicePlan =
  | { readonly kind: 'error'; readonly ecpayError: true; readonly message: string }
  | {
      readonly kind: 'success';
      readonly ecpayError: false;
      readonly values: UniformInvoiceValues;
      readonly jsonResponse: UniformInvoiceJsonResponse;
    };

export interface UniformInvoicePlanInput {
  /** `self.account_move` exists. */
  readonly hasInvoice: boolean;
  /** `invoice.name`. */
  readonly invoiceName: string | false | null;
  readonly response: EcpayUniformInvoiceResponse;
  /** `self.company_id.vat`. */
  readonly companyVat: string | false;
  /**
   * `_generate_qr_code_image`: the QR payload is passed through and the PNG
   * encoding is the caller's. Odoo always receives both payloads from ECPay.
   */
  readonly generateQrCode: (qrData: string | null) => string;
}

function pythonStr(value: unknown): string {
  if (value === null || value === undefined) {
    return 'None';
  }
  if (value === true) {
    return 'True';
  }
  if (value === false) {
    return 'False';
  }
  return String(value);
}

/**
 * pos_order.py:107-167 `l10n_tw_edi_get_uniform_invoice` after the HTTP call:
 *
 * - no linked invoice: "No invoice found linked to this record.";
 * - `RtnCode != 1`: the error template with the invoice name and `RtnMsg`
 *   (Python `%s` of None is "None");
 * - otherwise the ECPay creation date (which uses "+" instead of " ") is
 *   turned into the invoice month and a UTC datetime, and the response fields
 *   are mapped onto the order values and the returned JSON.
 *
 * `ecpay_error` is true in both error cases and false on success.
 */
export function uniformInvoicePlan(input: UniformInvoicePlanInput): UniformInvoicePlan {
  if (!input.hasInvoice) {
    return {
      kind: 'error',
      ecpayError: true,
      message: 'No invoice found linked to this record.',
    };
  }
  const response = input.response;
  if (response.RtnCode !== 1) {
    return {
      kind: 'error',
      ecpayError: true,
      message: `\n Invoice number: ${pythonStr(input.invoiceName)} \n Error: ${pythonStr(response.RtnMsg)}`,
    };
  }

  const createDate = response.IIS_Create_Date;
  // The date returned by ECPay uses "+" instead of " ".
  const parsedCreateDate = createDate ? createDate.replaceAll('+', ' ') : false;

  const values: UniformInvoiceValues = {
    invoice_month: parsedCreateDate ? invoiceMonth(parsedCreateDate) : false,
    iis_number: response.IIS_Number ?? false,
    iis_create_date: parsedCreateDate ? transferTime(parsedCreateDate) : false,
    iis_random_number: response.IIS_Random_Number ?? false,
    l10n_tw_edi_invoice_amount: response.IIS_Sales_Amount ?? 0,
    iis_tax_amount: response.IIS_Tax_Amount ?? 0,
    l10n_tw_edi_ecpay_seller_identifier: input.companyVat,
    l10n_tw_edi_carrier_number: response.IIS_Carrier_Num ?? false,
    l10n_tw_edi_carrier_type: response.IIS_Carrier_Type || false,
    pos_barcode: response.PosBarCode ?? false,
    qrcode_left: input.generateQrCode(response.QRCode_Left ?? null),
    qrcode_right: input.generateQrCode(response.QRCode_Right ?? null),
  };

  const jsonResponse: UniformInvoiceJsonResponse = {
    invoice_month: values.invoice_month,
    iis_number: values.iis_number,
    iis_create_date: values.iis_create_date,
    iis_random_number: values.iis_random_number,
    iis_tax_amount: values.iis_tax_amount,
    l10n_tw_edi_invoice_amount: values.l10n_tw_edi_invoice_amount,
    iis_identifier: response.IIS_Identifier ?? null,
    l10n_tw_edi_carrier_type: values.l10n_tw_edi_carrier_type,
    l10n_tw_edi_carrier_number: values.l10n_tw_edi_carrier_number,
    iis_category: response.IIS_Category ?? null,
    l10n_tw_edi_ecpay_seller_identifier: values.l10n_tw_edi_ecpay_seller_identifier,
    pos_barcode: values.pos_barcode,
    qrcode_left: values.qrcode_left,
    qrcode_right: values.qrcode_right,
  };

  return { kind: 'success', ecpayError: false, values, jsonResponse };
}

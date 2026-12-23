/**
 * ECPay receipt data of the POS order.
 *
 * l10n_tw_edi_ecpay_pos/receipt/pos_order_receipt.py and
 * static/src/app/utils/printer/generate_printer_data.js. QWeb rendering,
 * printing and the currency formatter stay with the caller.
 */

import { formatTaipeiDateTime } from './time';

export interface ReceiptLineLike {
  readonly priceSubtotalIncl: number;
  readonly qty: number;
}

export interface ReceiptLineAmounts {
  readonly price_subtotal_incl_custom: string;
  readonly price_unit_incl_custom: string;
}

/**
 * receipt/pos_order_receipt.py:14-20 `_order_receipt_generate_line_data`:
 * the always-tax-included subtotal and unit price, formatted by Odoo's
 * `_order_receipt_format_currency` (a caller callback). A zero quantity gives
 * a unit price of 0. Odoo zips the order lines with the base data; the lines
 * are the whole input here.
 */
export function receiptLineAmounts(
  lines: readonly ReceiptLineLike[],
  formatCurrency: (value: number) => string,
): ReceiptLineAmounts[] {
  return lines.map((line) => ({
    price_subtotal_incl_custom: formatCurrency(line.priceSubtotalIncl),
    price_unit_incl_custom: formatCurrency(line.qty ? line.priceSubtotalIncl / line.qty : 0),
  }));
}

export interface PrinterLineLike {
  readonly priceSubtotalIncl?: number;
  readonly qty?: number;
}

/**
 * generate_printer_data.js:55-69 `generateLineData`: the JS copy defaults a
 * missing subtotal to 0 with `|| 0`, and its unit price divides the raw
 * subtotal (undefined stays NaN), checking `qty` for truthiness and against 0.
 * Kept separate because those details differ from the Python receipt.
 */
export function printerLineAmounts(
  lines: readonly (PrinterLineLike | null | undefined)[],
  formatCurrency: (value: number) => string,
): ReceiptLineAmounts[] {
  return lines.map((line) => ({
    price_subtotal_incl_custom: formatCurrency(line?.priceSubtotalIncl || 0),
    price_unit_incl_custom:
      line?.qty && line.qty !== 0
        ? formatCurrency(line.priceSubtotalIncl! / line.qty)
        : formatCurrency(0),
  }));
}

export interface EcpayReceiptState {
  readonly fiscalCountryCode: string | false | null;
  readonly isEcpayEnabled: boolean;
  readonly isPrint: boolean;
  readonly isB2b: boolean;
  /** Boolean in Python; the POS frontend can store the error string instead. */
  readonly ecpayError: boolean | string | null;
}

/**
 * receipt/pos_order_receipt.py:24-32 and :67-74, and
 * generate_printer_data.js:13: the ECPay receipts are printed only for a TW
 * company with an ECPay-enabled config, the print flag, a non-B2B order and
 * no ECPay error.
 */
export function shouldPrintEcpayInvoice(state: EcpayReceiptState): boolean {
  return !(
    state.fiscalCountryCode !== 'TW' ||
    !state.isEcpayEnabled ||
    !state.isPrint ||
    state.isB2b ||
    Boolean(state.ecpayError)
  );
}

/** The two QWeb templates of receipt/pos_order_receipt.py:76-83. */
export const ECPAY_RECEIPT_TEMPLATE_IDS = [
  'l10n_tw_edi_ecpay_pos.ecpay_certificate_receipt',
  'l10n_tw_edi_ecpay_pos.ecpay_transaction_receipt',
] as const;

/** receipt/pos_order_receipt.py:84: the separator joining the three receipts. */
export const ECPAY_RECEIPT_SEPARATOR = '<div style="display:block; clear:both; height:4mm;"></div>';

/** receipt/pos_order_receipt.py:65-85 `order_receipt_generate_html`, up to rendering. */
export function receiptTemplatesToRender(state: EcpayReceiptState): string[] {
  return shouldPrintEcpayInvoice(state) ? [...ECPAY_RECEIPT_TEMPLATE_IDS] : [];
}

export interface EcpayPrintPlanInput {
  readonly isPrintEcpayInvoice: boolean;
  readonly ecpayError: boolean | string | null;
  readonly isOffline: boolean;
  readonly printBillActionTriggered: boolean;
}

export interface EcpayPrintPlan {
  /** `_getUniformInvoiceData(order, { throw: true })` runs before printing. */
  readonly fetchUniformInvoice: boolean;
  /** The two ECPay receipt iframes are generated and printed. */
  readonly printEcpayReceipts: boolean;
}

/**
 * pos_ticket_printer_plugin.js:11-27 `printOrderReceipt`: the guard before
 * and after `super()` is the same (not a bill print, online, printable ECPay
 * invoice, no ECPay error); the first branch fetches the invoice data, the
 * second prints the two ECPay receipts. Printing itself is out of scope.
 */
export function ecpayPrintPlan(input: EcpayPrintPlanInput): EcpayPrintPlan {
  const applies =
    !input.printBillActionTriggered &&
    !input.isOffline &&
    input.isPrintEcpayInvoice &&
    !input.ecpayError;
  return { fetchUniformInvoice: applies, printEcpayReceipts: applies };
}

export interface PosReceiptData {
  extra_data: Record<string, unknown>;
  image: Record<string, unknown>;
  [key: string]: unknown;
}

export interface ReceiptExtraInput extends EcpayReceiptState {
  readonly invoiceMonth: string | false;
  readonly iisNumber: string | false | null;
  readonly iisCreateDate: Date | false | null;
  readonly iisRandomNumber: string | false | null;
  readonly invoiceAmount: number;
  readonly taxAmount: number;
  readonly carrierNumber: string | false | null;
  readonly carrierType: string | false | null;
  readonly sellerIdentifier: string | false | null;
  readonly posBarcode: string | false | null;
  readonly qrcodeLeft: string | false | null;
  readonly qrcodeRight: string | false | null;
  /** `env.company.get_base_url()`. */
  readonly baseUrl: string;
  readonly formatCurrency: (value: number) => string;
}

/**
 * Python `urllib.parse.quote` with its default safe "/": letters, digits,
 * "_.-~" and "/" are kept, every other character becomes its UTF-8
 * percent-encoded bytes. `encodeURIComponent` differs by escaping "/".
 */
function quote(value: string): string {
  const alwaysSafe = /[A-Za-z0-9_.\-~/]/;
  let result = '';
  for (const char of value) {
    if (alwaysSafe.test(char)) {
      result += char;
      continue;
    }
    for (const byte of new TextEncoder().encode(char)) {
      result += `%${byte.toString(16).toUpperCase().padStart(2, '0')}`;
    }
  }
  return result;
}

/**
 * receipt/pos_order_receipt.py:22-63 `order_receipt_generate_data`: on a
 * printable ECPay receipt it adds the invoice data, the formatted amounts
 * (total is the invoice amount minus tax, formatted after the subtraction),
 * the Taipei creation date, the Code128 barcode URL and the QR data URIs.
 *
 * Odoo mutates the `super()` dict; this returns a copy with new
 * `extra_data`/`image` objects and leaves the input untouched. When the
 * receipt is not printable the base data is returned unchanged.
 */
export function receiptExtraData<T extends PosReceiptData>(base: T, input: ReceiptExtraInput): T {
  if (!shouldPrintEcpayInvoice(input)) {
    return base;
  }
  const extraData: Record<string, unknown> = {
    ...base.extra_data,
    isPrintEcpayInvoice: true,
    ecpay_error: input.ecpayError,
    account_fiscal_country_code: input.fiscalCountryCode,
    invoice_month: input.invoiceMonth,
    iis_number: input.iisNumber,
    iis_create_date: input.iisCreateDate ? formatTaipeiDateTime(input.iisCreateDate) : false,
    iis_random_number: input.iisRandomNumber,
    l10n_tw_edi_invoice_amount: input.formatCurrency(input.invoiceAmount),
    iis_tax_amount: input.formatCurrency(input.taxAmount),
    total_amount: input.formatCurrency(input.invoiceAmount - input.taxAmount),
    l10n_tw_edi_carrier_number: input.carrierNumber,
    l10n_tw_edi_carrier_type: input.carrierType,
    l10n_tw_edi_ecpay_seller_identifier: input.sellerIdentifier,
  };
  const image: Record<string, unknown> = { ...base.image, pos_barcode: input.posBarcode };
  if (input.posBarcode) {
    image.pos_barcode_src = `${input.baseUrl}/report/barcode/Code128/${quote(String(input.posBarcode))}`;
  }
  if (input.qrcodeLeft) {
    image.qrcode_left = 'data:image/png;base64,' + input.qrcodeLeft;
  }
  if (input.qrcodeRight) {
    image.qrcode_right = 'data:image/png;base64,' + input.qrcodeRight;
  }
  return { ...base, extra_data: extraData, image };
}

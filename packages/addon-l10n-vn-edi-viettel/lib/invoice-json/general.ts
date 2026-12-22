// Pure port of the general SInvoice invoice information of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel/models/account_move.py
//   _l10n_vn_edi_add_general_invoice_information :444-493
// (Odoo 20 @ 67611077d3ee).
// The recordset, uuid generation, Datetime.now() and the ORM stay in the
// caller: it passes the issue date and the transaction uuid.

import { floatRound } from '@odoo/pkg-currency/float-round';
import { floatRepr } from '@odoo/pkg-tax';

import { formatDate } from '../sinvoice-format';

export interface OriginInvoice {
  readonly invoiceNumber: string | null;
  readonly issueDate: Date | null;
  readonly templateCode: string | null;
}

export interface GeneralInvoiceInfoInput {
  readonly transactionUuid: string;
  readonly templateCode: string;
  readonly invoiceSeries: string;
  readonly issueDate: Date | null;
  /** `invoice.currency_id.name`. */
  readonly currencyName: string;
  readonly paymentState: string;
  /** `company.currency_id.name`. */
  readonly companyCurrencyName: string;
  /** `invoice.invoice_currency_rate`, used when the company currency is VND. */
  readonly invoiceCurrencyRate: number;
  /** `res.currency._get_conversion_rate` to VND when the company currency is not VND. */
  readonly conversionRate?: number;
  readonly moveType: string;
  readonly adjustmentType: string | null;
  readonly reversedEntry?: OriginInvoice | null;
  readonly replacementOrigin?: OriginInvoice | null;
  readonly agreementDocumentName: string | null;
  readonly agreementDocumentDate: Date | null;
}

export interface GeneralInvoiceInfo {
  transactionUuid: string;
  templateCode: string;
  invoiceSeries: string;
  invoiceIssuedDate: number;
  currencyCode: string;
  adjustmentType: string;
  paymentStatus: boolean;
  cusGetInvoiceRight: true;
  validation: 1;
  exchangeRate?: string;
  adjustmentInvoiceType?: string;
  originalInvoiceId?: string | false;
  originalInvoiceIssueDate?: number;
  originalTemplateCode?: string | false;
  additionalReferenceDesc?: string | false;
  additionalReferenceDate?: number;
}

/** `float_repr(float_round(rate, 2), 2)`: two decimals, half-up. */
function formatExchangeRate(rate: number): string {
  return floatRepr(floatRound(rate, { precisionDigits: 2 }), 2);
}

/**
 * _l10n_vn_edi_add_general_invoice_information (account_move.py:444-493):
 * the template/series/date/currency header, the exchange rate of a foreign
 * currency, and for credit notes or replacements the adjustment block that
 * points at the original invoice. Odoo's unset Char fields are False; they
 * are kept as false here so the JSON stays identical.
 */
export function generalInvoiceInfo(input: GeneralInvoiceInfoInput): GeneralInvoiceInfo {
  const info: GeneralInvoiceInfo = {
    transactionUuid: input.transactionUuid,
    templateCode: input.templateCode,
    invoiceSeries: input.invoiceSeries,
    invoiceIssuedDate: formatDate(input.issueDate),
    currencyCode: input.currencyName,
    adjustmentType: '1',
    paymentStatus: input.paymentState === 'in_payment' || input.paymentState === 'paid',
    cusGetInvoiceRight: true,
    validation: 1,
  };

  if (input.currencyName !== 'VND') {
    const exchangeRate =
      input.companyCurrencyName === 'VND' ? 1 / input.invoiceCurrencyRate : input.conversionRate;
    if (exchangeRate !== undefined) {
      info.exchangeRate = formatExchangeRate(exchangeRate);
    }
  }

  const adjustmentOrigin =
    input.moveType === 'out_refund' ? input.reversedEntry : input.replacementOrigin;
  if (adjustmentOrigin) {
    info.adjustmentType = input.moveType === 'out_refund' ? '5' : '3';
    info.adjustmentInvoiceType = input.adjustmentType || '';
    info.originalInvoiceId = adjustmentOrigin.invoiceNumber ?? false;
    info.originalInvoiceIssueDate = formatDate(adjustmentOrigin.issueDate);
    info.originalTemplateCode = adjustmentOrigin.templateCode ?? false;
    info.additionalReferenceDesc = input.agreementDocumentName ?? false;
    info.additionalReferenceDate = formatDate(input.agreementDocumentDate);
  }

  return info;
}

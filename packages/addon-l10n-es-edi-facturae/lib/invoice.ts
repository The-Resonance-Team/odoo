// Invoice-level Facturae payload values and export decisions.
//
// Source: odoo-old/addons/l10n_es_edi_facturae/models/account_move.py (Odoo 20
// @ 67611077d3ee): _l10n_es_edi_facturae_get_filename :183-185, _get_tax_period
// :187-195, _get_corrective_data :230-263, export_facturae :392-568 and
// _l10n_es_facturae_sign_xml :846-895. Recordsets stay in the caller: the
// functions take plain invoice values and return the values the QWeb template
// would read.

import { DEFAULT_REASON_CODE, SPANISH_CREDIT_REASON_TYPE } from './constants';
import { FacturaeError } from './errors';
import { pythonFixed } from './python-round';

/** The <TaxPeriod> / <InvoicingPeriod> pair of ISO dates. */
export interface TaxPeriod {
  readonly StartDate: string;
  readonly EndDate: string;
}

/** _l10n_es_edi_facturae_get_filename (account_move.py:183-185). */
export function getFacturaeFilename(name: string): string {
  return `${name.replaceAll('/', '_')}_facturae_signed.xml`;
}

/**
 * _l10n_es_edi_facturae_get_tax_period (account_move.py:187-195), fallback
 * branch: the month of the invoice date, start_of(date, 'month') and
 * end_of(date, 'month'). The l10n_es_reports MOD303 branch is not ported; a
 * caller that has the period can pass it to getCorrectiveData instead.
 */
export function getTaxPeriod(date: string): { readonly start: string; readonly end: string } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const month = match ? Number(match[2]) : 0;
  if (!match || month < 1 || month > 12) {
    throw new FacturaeError(`Invalid invoice date: ${date}`);
  }
  const [, year, monthText] = match;
  const lastDay = new Date(Date.UTC(Number(year), month, 0)).getUTCDate();
  return {
    start: `${year}-${monthText}-01`,
    end: `${year}-${monthText}-${String(lastDay).padStart(2, '0')}`,
  };
}

/** The original invoice a refund is linked to, as the corrective data reads it. */
export interface RefundedInvoiceInput {
  readonly name: string;
  readonly date: string;
  /** A precomputed period (for example the l10n_es_reports one); defaults to the month of date. */
  readonly taxPeriod?: { readonly start: string; readonly end: string } | null;
}

/** Everything _l10n_es_edi_facturae_get_corrective_data reads from the move. */
export interface CorrectiveDataInput {
  readonly isRefund: boolean;
  readonly refundedInvoice?: RefundedInvoiceInput | null;
  readonly originalInvoiceCredited?: string | null;
  readonly invoicingPeriodStart?: string | null;
  readonly invoicingPeriodEnd?: string | null;
  readonly reasonCode?: string | null;
}

/** The <Corrective> node values. */
export interface FacturaeCorrectiveData {
  readonly refundedInvoiceRecord: string;
  readonly ReasonCode: string;
  readonly Reason: string;
  readonly TaxPeriod: TaxPeriod;
}

/**
 * _l10n_es_edi_facturae_get_corrective_data (account_move.py:230-263): the
 * corrective node for a refund, from the linked original invoice or from the
 * manually entered original number and period; null for a non-refund (Odoo
 * returns {}). The two UserError messages are FacturaeError.
 */
export function getCorrectiveData(input: CorrectiveDataInput): FacturaeCorrectiveData | null {
  if (!input.isRefund) return null;
  let invoiceName: string;
  let startDate: string;
  let endDate: string;
  const refunded = input.refundedInvoice;
  if (refunded) {
    invoiceName = refunded.name;
    const period = refunded.taxPeriod ?? getTaxPeriod(refunded.date);
    startDate = period.start;
    endDate = period.end;
  } else if (input.originalInvoiceCredited) {
    invoiceName = input.originalInvoiceCredited;
    startDate = input.invoicingPeriodStart ?? '';
    endDate = input.invoicingPeriodEnd ?? '';
    if (!startDate || !endDate) {
      throw new FacturaeError(
        'Please fill in the invoicing period (start and end date) before generating the corrective Facturae document.',
      );
    }
  } else {
    throw new FacturaeError(
      "To generate a Facturae corrective document, link the refund to its original invoice or, if it is not in the system, fill in the 'Original Invoice Credited' field.",
    );
  }
  const reasonCode = input.reasonCode || DEFAULT_REASON_CODE;
  const reason = SPANISH_CREDIT_REASON_TYPE[reasonCode];
  if (reason === undefined) {
    throw new FacturaeError(`Unknown Facturae reason code: ${reasonCode}`);
  }
  return {
    refundedInvoiceRecord: invoiceName,
    ReasonCode: reasonCode,
    Reason: reason,
    TaxPeriod: { StartDate: startDate, EndDate: endDate },
  };
}

/** <InvoiceDocumentType> (account_move.py:439): 'FA' for F2/R5, else 'FC'. */
export function invoiceDocumentType(invoiceType: string | null | undefined): 'FA' | 'FC' {
  return invoiceType === 'F2' || invoiceType === 'R5' ? 'FA' : 'FC';
}

/** <InvoiceClass> (account_move.py:440): 'OR' for a refund, else 'OO'. */
export function invoiceClass(isRefund: boolean): 'OR' | 'OO' {
  return isRefund ? 'OR' : 'OO';
}

/**
 * OperationDate (account_move.py:423-425): the delivery date only when it is
 * set and differs from the invoice date.
 */
export function getOperationDate(
  deliveryDate: string | null | undefined,
  invoiceDate: string | null | undefined,
): string | null {
  return deliveryDate && deliveryDate !== invoiceDate ? deliveryDate : null;
}

/**
 * <ExchangeRate> (account_move.py:445): Python `f"{round(rate, 4):.4f}"`, which
 * is one correctly rounded half-even formatting at four decimals.
 */
export function formatExchangeRate(rate: number): string {
  return pythonFixed(rate, 4);
}

/** <LanguageName> (account_move.py:446): the language code before the first '_'. */
export function getLanguageName(lang: string | null | undefined): string {
  return (lang || 'en_US').split('_')[0] as string;
}

/** markupsafe's Markup.striptags regex, used by account_move.py:434-435. */
export function stripTags(text: string): string {
  return text.replace(/<!--.*?-->|<[^>]*>/g, '');
}

/**
 * <LegalLiterals> (account_move.py:434-435): the narration with tags stripped,
 * split on ';'; null when nothing is left (Odoo's False).
 */
export function getLegalLiterals(narration: string | null | undefined): string[] | null {
  const stripped = narration ? stripTags(narration) : '';
  return stripped ? stripped.split(';') : null;
}

/** refund_multiplier (account_move.py:518): -1 for a refund, 1 otherwise. */
export function refundMultiplier(isRefund: boolean): 1 | -1 {
  return isRefund ? -1 : 1;
}

/**
 * The XAdES SignerRole (account_move.py:565-567): 'supplier' only for an
 * out_invoice; every other move type, including an out_refund, is 'customer'.
 */
export function getSignerRole(moveType: string): 'supplier' | 'customer' {
  return moveType === 'out_invoice' ? 'supplier' : 'customer';
}

/**
 * <InvoiceIssuerType> (facturae_templates.xml:288): 'EM' when the move is
 * outgoing (move_type starts with 'out_'), else 'RE'.
 */
export function getInvoiceIssuerType(moveType: string): 'EM' | 'RE' {
  return moveType.startsWith('out_') ? 'EM' : 'RE';
}

/**
 * InvoicingPeriod (account_move.py:555-563): only a non-refund with both
 * period dates gets one.
 */
export function getInvoicingPeriod(
  isRefund: boolean,
  start: string | null | undefined,
  end: string | null | undefined,
): TaxPeriod | null {
  if (isRefund || !start || !end) return null;
  return { StartDate: start, EndDate: end };
}

/** One amount with its company-currency equivalent. */
export interface AmountPair {
  readonly TotalAmount: number;
  readonly EquivalentInEuros: number;
}

/** The three batch amounts of <FileHeader>. */
export interface BatchAmounts {
  readonly TotalInvoicesAmount: AmountPair;
  readonly TotalOutstandingAmount: AmountPair;
  readonly TotalExecutableAmount: AmountPair;
}

/**
 * Batch totals (account_move.py:540-551): every amount is the absolute value
 * of the signed total, in the invoice currency and in company currency.
 */
export function getBatchAmounts(
  amountTotalInCurrencySigned: number,
  amountTotalSigned: number,
): BatchAmounts {
  const pair = (): AmountPair => ({
    TotalAmount: Math.abs(amountTotalInCurrencySigned),
    EquivalentInEuros: Math.abs(amountTotalSigned),
  });
  return {
    TotalInvoicesAmount: pair(),
    TotalOutstandingAmount: pair(),
    TotalExecutableAmount: pair(),
  };
}

/** What getInvoiceIssueData reads from the move and its context. */
export interface InvoiceIssueDataInput {
  readonly ref?: string | null;
  readonly deliveryDate?: string | null;
  readonly invoiceDate?: string | null;
  readonly invoiceCurrencyName: string;
  readonly invoiceCurrencyRate: number;
  readonly lang?: string | null;
  readonly invoicingPeriodStart?: string | null;
  readonly invoicingPeriodEnd?: string | null;
  readonly isRefund: boolean;
}

/** The <InvoiceIssueData> values. */
export interface InvoiceIssueData {
  readonly OperationDate: string | null;
  readonly ExchangeRateDetails: boolean;
  readonly ExchangeRate: string;
  readonly LanguageName: string;
  readonly InvoicingPeriod: TaxPeriod | null;
  readonly ReceiverTransactionReference: string | null;
  readonly FileReference: string | null;
  readonly ReceiverContractReference: string | null;
}

/**
 * <InvoiceIssueData> (account_move.py:442-452): the operation date, the
 * exchange-rate details when the invoice currency is not EUR, the language,
 * the optional invoicing period and the invoice reference (truncated to 20
 * characters) repeated in its three reference nodes.
 */
export function getInvoiceIssueData(input: InvoiceIssueDataInput): InvoiceIssueData {
  const invoiceRef = input.ref ? input.ref.slice(0, 20) : null;
  return {
    OperationDate: getOperationDate(input.deliveryDate, input.invoiceDate),
    ExchangeRateDetails: input.invoiceCurrencyName !== 'EUR',
    ExchangeRate: formatExchangeRate(input.invoiceCurrencyRate),
    LanguageName: getLanguageName(input.lang),
    InvoicingPeriod: getInvoicingPeriod(
      input.isRefund,
      input.invoicingPeriodStart,
      input.invoicingPeriodEnd,
    ),
    ReceiverTransactionReference: invoiceRef,
    FileReference: invoiceRef,
    ReceiverContractReference: invoiceRef,
  };
}

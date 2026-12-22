// Pure amount decisions for the MyInvois export.
// Source: odoo-old/addons/l10n_my_edi/models/account_edi_xml_ubl_my.py
// Currency records, reconciliation and float formatting are reduced to plain
// numbers so the decisions can be tested without a database.

/** `float_invert` (odoo/tools/float_utils.py:413-424): an accurate 1/x. */
function floatInvert(value: number): number {
  const [coefficientText, exponentText] = value.toExponential(15).split('e');
  const coefficient = Number(coefficientText);
  return Number(`${coefficientText}e${-Number(exponentText)}`) / coefficient ** 2;
}

/** Python's `round`: half to even. */
function roundHalfEven(value: number): number {
  const floor = Math.floor(value);
  const difference = value - floor;
  if (difference > 0.5) {
    return floor + 1;
  }
  if (difference < 0.5) {
    return floor;
  }
  return floor % 2 === 0 ? floor : floor + 1;
}

/**
 * `float_round` with HALF-UP (odoo/tools/float_utils.py:72-155): normalize to
 * the precision, tip exact ties away from zero with an epsilon scaled to the
 * value, round half to even, then de-normalize. Small precisions are inverted
 * first to reduce representation error.
 */
export function roundHalfUp(value: number, rounding: number): number {
  if (!rounding || value === 0) {
    return 0;
  }
  let factor = rounding;
  let normalize = (input: number) => input / factor;
  let denormalize = (input: number) => input * factor;
  if (factor < 1) {
    factor = floatInvert(factor);
    [normalize, denormalize] = [denormalize, normalize];
  }
  const normalized = normalize(value);
  const epsilon = 2 ** (Math.log2(Math.abs(normalized)) - 50);
  return denormalize(roundHalfEven(normalized + Math.sign(normalized) * epsilon));
}

/** `res.currency.compare_amounts` = `float_compare` (odoo/tools/float_utils.py:216-263). */
export function compareAmounts(first: number, second: number, rounding: number): number {
  if (first === second) {
    return 0;
  }
  const delta = roundHalfUp(first, rounding) - roundHalfUp(second, rounding);
  if (delta === 0 || Math.abs(roundHalfUp(delta, rounding)) < rounding) {
    return 0;
  }
  return delta < 0 ? -1 : 1;
}

export interface ExchangeRateValues {
  readonly sourceCurrencyCode: string;
  readonly targetCurrencyCode: string;
  readonly calculationRate: number;
}

/**
 * `cac:TaxExchangeRate` (account_edi_xml_ubl_my.py:432-446): nothing for MYR,
 * otherwise the MYR rate recomputed from the base-line totals so that it also
 * works for consolidated documents. Odoo rounds with the MYR currency
 * precision.
 */
export function exchangeRateValues(input: {
  readonly currencyName: string;
  readonly totalCompanyCurrency: number;
  readonly totalCurrency: number;
  readonly myrRounding: number;
}): ExchangeRateValues | null {
  if (input.currencyName === 'MYR') {
    return null;
  }
  return {
    sourceCurrencyCode: input.currencyName,
    targetCurrencyCode: 'MYR',
    calculationRate: roundHalfUp(
      Math.abs(input.totalCompanyCurrency) / (input.totalCurrency || 1),
      input.myrRounding,
    ),
  };
}

export interface ReconciledPartial {
  readonly amount: number;
  readonly moveId: number;
  readonly moveType: string;
  readonly date?: string | null;
}

/**
 * `_l10n_my_edi_get_prepaid_amount` (account_edi_xml_ubl_my.py:803-827):
 * only reconciled payments dated strictly before the invoice date count as a
 * prepayment; exchange-difference entries and credit notes are excluded, and a
 * fully prepaid invoice reports 0 (LHDN refuses a PayableAmount of 0).
 */
export function prepaidAmount(input: {
  readonly invoiceDate?: string | null;
  readonly amountTotal: number;
  readonly currencyRounding: number;
  readonly partials: readonly ReconciledPartial[];
  readonly exchangeDiffMoveIds?: readonly number[];
}): number {
  if (!input.invoiceDate) {
    return 0.0;
  }
  const exchangeDiffMoveIds = input.exchangeDiffMoveIds ?? [];
  const prepaid = input.partials
    .filter(
      (partial) =>
        !exchangeDiffMoveIds.includes(partial.moveId) &&
        partial.moveType !== 'out_refund' &&
        partial.moveType !== 'in_refund' &&
        Boolean(partial.date) &&
        partial.date! < input.invoiceDate!,
    )
    .reduce((sum, partial) => sum + partial.amount, 0);
  if (compareAmounts(prepaid, input.amountTotal, input.currencyRounding) >= 0) {
    return 0.0;
  }
  return prepaid;
}

export interface PaidAmounts {
  readonly totalPaidAmount: number;
  readonly totalPaidAmountCurrency: number;
}

/**
 * `_add_myinvois_document_monetary_total_vals`
 * (account_edi_xml_ubl_my.py:192-207): the prepaid amounts summed in company
 * currency (through the invoice rate) and in invoice currency.
 */
export function paidAmounts(
  prepaidPerInvoice: readonly {
    readonly invoiceCurrencyRate: number;
    readonly prepaidAmount: number;
  }[],
): PaidAmounts {
  return {
    totalPaidAmount: prepaidPerInvoice.reduce(
      (sum, invoice) => sum + invoice.prepaidAmount * invoice.invoiceCurrencyRate,
      0,
    ),
    totalPaidAmountCurrency: prepaidPerInvoice.reduce(
      (sum, invoice) => sum + invoice.prepaidAmount,
      0,
    ),
  };
}

export interface DocumentPaidAmounts {
  /** The `cac:PrepaidPayment/cbc:PaidAmount` value, or null when the node is omitted. */
  readonly prepaidAmount: number | null;
  readonly payableAmount: number;
}

/**
 * `_add_myinvois_document_monetary_total_nodes`
 * (account_edi_xml_ubl_my.py:448-470): consolidated documents and adjustment
 * notes report no prepayment; the payable amount is the tax-inclusive total
 * minus the reported prepayment.
 */
export function documentPaidAmounts(input: {
  readonly documentTypeCode: string;
  readonly isConsolidated: boolean;
  readonly isAdjustment: boolean;
  readonly totalPaidAmount: number;
  readonly taxInclusiveAmount: number;
}): DocumentPaidAmounts {
  let amountPaid = input.totalPaidAmount;
  if (input.isConsolidated) {
    amountPaid = 0;
  }
  if (input.isAdjustment) {
    amountPaid = 0;
  }
  return {
    prepaidAmount: amountPaid ? amountPaid : null,
    payableAmount: input.taxInclusiveAmount - amountPaid,
  };
}

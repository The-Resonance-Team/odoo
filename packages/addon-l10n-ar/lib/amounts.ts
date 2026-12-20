/**
 * ARCA amount mapping of l10n_ar (models/account_move.py:302-454).
 *
 * Odoo aggregates the invoice's base lines with `account.tax`
 * grouping functions and this module maps the result to the amounts ARCA
 * expects. The tax engine is `@odoo/pkg-tax`'s job, so these functions take
 * its aggregated rows (a grouping value plus base and tax amounts) instead of
 * recomputing them.
 */
import { isIibbPerceptionTaxGroup, isOtherNationalIndTaxGroup, isVatTaxGroup } from './tax-groups';
import { AR_CODES_USED_FOR_INVOICE_AND_REFUND } from './document-types';

/** Odoo's float_round HALF-UP, minimizing IEEE-754 tie errors (odoo/tools/float_utils.py:72-130). */
export function floatRoundHalfUp(value: number, precisionDigits = 2): number {
  if (value === 0) return 0;
  const factor = 10 ** precisionDigits;
  const normalized = value * factor;
  const epsilon = 2 ** (Math.log2(Math.abs(normalized)) - 50);
  return roundHalfEven(normalized + Math.sign(normalized) * epsilon) / factor;
}

/** Python's round(): ties to the nearest even integer. */
function roundHalfEven(value: number): number {
  const floor = Math.floor(value);
  const difference = value - floor;
  if (difference > 0.5) return floor + 1;
  if (difference < 0.5) return floor;
  return floor % 2 === 0 ? floor : floor + 1;
}

/** One row of an aggregated tax detail, keyed by a grouping value. */
export interface ArTaxAggregateRow {
  readonly key: string | boolean | null;
  readonly baseAmountCurrency: number;
  readonly taxAmountCurrency: number;
}

/**
 * The six aggregations _l10n_ar_get_amounts reads
 * (models/account_move.py:343-353), each keyed by its grouping value.
 */
export interface ArAmountsAggregations {
  readonly haveVatAfipCode: readonly ArTaxAggregateRow[];
  readonly haveVatAfipNot012: readonly ArTaxAggregateRow[];
  readonly vatAfipCode: readonly ArTaxAggregateRow[];
  readonly tributeAfipCode: readonly ArTaxAggregateRow[];
  readonly inProfitsGroup: readonly ArTaxAggregateRow[];
  readonly tribute09NonProfit: readonly ArTaxAggregateRow[];
}

export interface ArAmountsResult {
  vatAmount: number;
  vatTaxableAmount: number;
  vatExemptBaseAmount: number;
  vatUntaxedBaseAmount: number;
  notVatTaxesAmount: number;
  iibbPercAmount: number;
  munPercAmount: number;
  internTaxAmount: number;
  otherTaxesAmount: number;
  profitsPercAmount: number;
  vatPercAmount: number;
  otherPercAmount: number;
  tribute09NonProfit?: number;
}

/**
 * _l10n_ar_get_amounts (models/account_move.py:302-423): map the aggregated
 * tax details to the ARCA amounts. A letter C document reports its whole
 * untaxed amount as VAT taxable, and a refund using a shared ARCA code
 * reports every amount negative.
 */
export function l10nArAmounts(
  aggregations: ArAmountsAggregations,
  options: {
    readonly letter?: string | null;
    readonly amountUntaxed?: number;
    readonly refund?: boolean;
    readonly documentTypeCode?: string | null;
  } = {},
): ArAmountsResult {
  const result: ArAmountsResult = {
    vatAmount: 0,
    vatTaxableAmount: 0,
    vatExemptBaseAmount: 0,
    vatUntaxedBaseAmount: 0,
    notVatTaxesAmount: 0,
    iibbPercAmount: 0,
    munPercAmount: 0,
    internTaxAmount: 0,
    otherTaxesAmount: 0,
    profitsPercAmount: 0,
    vatPercAmount: 0,
    otherPercAmount: 0,
  };
  for (const row of aggregations.haveVatAfipCode) {
    if (row.key) result.vatAmount = row.taxAmountCurrency;
    else result.notVatTaxesAmount = row.taxAmountCurrency;
  }
  for (const row of aggregations.haveVatAfipNot012) {
    if (row.key) result.vatTaxableAmount = row.baseAmountCurrency;
  }
  for (const row of aggregations.vatAfipCode) {
    if (row.key === '2') result.vatExemptBaseAmount = row.baseAmountCurrency;
    else if (row.key === '1') result.vatUntaxedBaseAmount = row.baseAmountCurrency;
  }
  for (const row of aggregations.tributeAfipCode) {
    if (row.key === '07') result.iibbPercAmount = row.taxAmountCurrency;
    else if (row.key === '08') result.munPercAmount = row.taxAmountCurrency;
    else if (row.key === '04') result.internTaxAmount = row.taxAmountCurrency;
    else if (row.key === '99') result.otherTaxesAmount = row.taxAmountCurrency;
    else if (row.key === '06') result.vatPercAmount = row.taxAmountCurrency;
  }
  for (const row of aggregations.inProfitsGroup) {
    if (row.key) result.profitsPercAmount = row.taxAmountCurrency;
  }
  for (const row of aggregations.tribute09NonProfit) {
    if (row.key) result.tribute09NonProfit = row.taxAmountCurrency;
  }
  if (options.letter === 'C') result.vatTaxableAmount = options.amountUntaxed ?? 0;
  const refund =
    options.refund && AR_CODES_USED_FOR_INVOICE_AND_REFUND.includes(options.documentTypeCode ?? '');
  for (const key of Object.keys(result) as (keyof ArAmountsResult)[]) {
    if (refund) result[key] = (result[key] as number) * -1;
    result[key] = floatRoundHalfUp(result[key] as number, 2);
  }
  return result;
}

/** One VAT line of the ARCA export (_get_vat). */
export interface ArVatExportLine {
  readonly Id: string;
  readonly BaseImp: number;
  readonly Importe: number;
}

/**
 * _get_vat (models/account_move.py:425-454): the VAT lines sent to ARCA,
 * grouped by VAT code. Codes 0/1/2 and lines whose base and tax cancel out
 * are omitted; code 3 (0%) always reports a zero amount. A refund that shares
 * its document type with the invoice it reverses is exported negative.
 */
export function l10nArVatLines(
  rows: readonly ArTaxAggregateRow[],
  options: {
    readonly refund?: boolean;
    readonly documentTypeCode?: string | null;
  } = {},
): ArVatExportLine[] {
  const amountSign =
    options.refund && AR_CODES_USED_FOR_INVOICE_AND_REFUND.includes(options.documentTypeCode ?? '')
      ? -1
      : 1;
  const result: ArVatExportLine[] = [];
  for (const row of rows) {
    const vatAfipCode = row.key;
    const base = floatRoundHalfUp(amountSign * row.baseAmountCurrency, 2);
    const amount = floatRoundHalfUp(amountSign * row.taxAmountCurrency, 2);
    if (
      typeof vatAfipCode === 'string' &&
      !['0', '1', '2'].includes(vatAfipCode) &&
      (base !== 0 || amount !== 0)
    ) {
      result.push({ Id: vatAfipCode, BaseImp: base, Importe: vatAfipCode === '3' ? 0.0 : amount });
    }
  }
  return result;
}

/**
 * _l10n_ar_get_invoice_totals_for_report (models/account_move.py:481-510):
 * the tax-group ids the printed report removes from the totals summary. VAT
 * groups are always removed, other national indirect taxes too, and IIBB
 * perceptions on a transparency document (codes 6/7/8).
 */
export function taxGroupIdsToExcludeForReport(input: {
  readonly taxGroups: readonly {
    readonly id: number;
    readonly vatAfipCode?: string | null;
    readonly tributeAfipCode?: string | null;
  }[];
  readonly transparencyDocument: boolean;
}): number[] {
  return input.taxGroups
    .filter(
      (group) =>
        isOtherNationalIndTaxGroup(group.tributeAfipCode) ||
        isVatTaxGroup(group.vatAfipCode) ||
        (input.transparencyDocument && isIibbPerceptionTaxGroup(group.tributeAfipCode)),
    )
    .map((group) => group.id);
}

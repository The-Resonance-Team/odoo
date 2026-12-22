// FatturaPA grouping keys and tax-line values.
//
// Source: odoo-old/addons/l10n_it_edi/models/account_move.py
//   _l10n_it_edi_get_tax_lines_xml_values      :589-614
//   _l10n_it_edi_grouping_function_base_lines  :625-639
//   _l10n_it_edi_grouping_function_tax_lines   :641-671
//   _l10n_it_edi_grouping_function_total       :673-682
//
// Grouping keys follow pkg-tax: equal `key` means equal grouping key.

import { floatIsZero } from '@odoo/pkg-currency/float-round';

/** The tax fields the grouping functions read. */
export interface ItGroupingTax {
  readonly amount: number;
  readonly amountType: string;
  readonly taxExigibility?: string | false | null;
  readonly exemptReason?: string | false | null;
  /** invoice_legal_notes after html2plaintext. */
  readonly invoiceLegalNotes?: string | false | null;
  readonly isSplitPayment?: boolean;
  readonly withholdingType?: string | false | null;
  readonly pensionFundType?: string | false | null;
}

/** One tax data entry of a base line (pkg-tax `BaseLineTaxData` reduced). */
export interface ItGroupingTaxData {
  readonly tax: ItGroupingTax;
  readonly isReverseCharge: boolean;
  readonly groupChildren?: readonly ItGroupingTax[] | null;
}

export interface ItGroupingKey {
  readonly key: string;
}

export interface ItBaseLineGroupingKey extends ItGroupingKey {
  readonly taxAmountField: number;
  readonly taxAmountTypeField: string;
  readonly skip: boolean;
}

export interface ItTaxLineGroupingKey extends ItBaseLineGroupingKey {
  readonly exemptReason: string | null;
  readonly invoiceLegalNotes: string;
  readonly taxExigibilityCode: 'S' | 'D' | 'I' | null;
}

export interface ItTotalGroupingKey extends ItGroupingKey {
  readonly include: boolean;
}

/** The tax percentage as FatturaPA expects it: the -11.5 / -4.6 withholding is a -23% tax. */
export function taxAmountField(tax: ItGroupingTax): number {
  return tax.amount === -11.5 || tax.amount === -4.6 ? -23.0 : tax.amount;
}

function isNegSplitPayment(taxData: ItGroupingTaxData): boolean {
  return (
    taxData.tax.amount < 0 &&
    (taxData.groupChildren ?? []).some((child) => Boolean(child.isSplitPayment))
  );
}

function isWithholding(tax: ItGroupingTax): boolean {
  return Boolean(tax.withholdingType);
}

function isPensionFund(tax: ItGroupingTax): boolean {
  return Boolean(tax.pensionFundType);
}

/**
 * _l10n_it_edi_grouping_function_base_lines (:625-639): no tax data has no
 * key; reverse charge, negative split payment, withholding and pension fund
 * taxes are skipped.
 */
export function groupingFunctionBaseLines(
  _baseLine: unknown,
  taxData: ItGroupingTaxData | null | undefined,
): ItBaseLineGroupingKey | null {
  if (!taxData) return null;
  const tax = taxData.tax;
  const taxAmount = taxAmountField(tax);
  const skip =
    taxData.isReverseCharge ||
    isNegSplitPayment(taxData) ||
    isWithholding(tax) ||
    isPensionFund(tax);
  return {
    key: JSON.stringify([taxAmount, tax.amountType, skip]),
    taxAmountField: taxAmount,
    taxAmountTypeField: tax.amountType,
    skip,
  };
}

/**
 * _l10n_it_edi_grouping_function_tax_lines (:641-671): the base-line key plus
 * the exemption reason, legal notes and VAT exigibility. Split payment is 'S',
 * on payment 'D', on invoice 'I'.
 */
export function groupingFunctionTaxLines(
  _baseLine: unknown,
  taxData: ItGroupingTaxData | null | undefined,
): ItTaxLineGroupingKey | null {
  if (!taxData) return null;
  const tax = taxData.tax;
  const base = groupingFunctionBaseLines(_baseLine, taxData);
  if (!base) return null;
  let taxExigibilityCode: 'S' | 'D' | 'I' | null;
  if (tax.isSplitPayment || (taxData.groupChildren ?? []).some((child) => child.isSplitPayment)) {
    taxExigibilityCode = 'S';
  } else if (tax.taxExigibility === 'on_payment') {
    taxExigibilityCode = 'D';
  } else if (tax.taxExigibility === 'on_invoice') {
    taxExigibilityCode = 'I';
  } else {
    taxExigibilityCode = null;
  }
  const exemptReason = tax.exemptReason || null;
  const invoiceLegalNotes = tax.invoiceLegalNotes || '';
  return {
    ...base,
    key: JSON.stringify([
      base.taxAmountField,
      base.taxAmountTypeField,
      base.skip,
      exemptReason,
      invoiceLegalNotes,
      taxExigibilityCode,
    ]),
    exemptReason,
    invoiceLegalNotes,
    taxExigibilityCode,
  };
}

/** _l10n_it_edi_grouping_function_total (:673-682): `not skip`, as a key. */
export function groupingFunctionTotal(
  _baseLine: unknown,
  taxData: ItGroupingTaxData | null | undefined,
): ItTotalGroupingKey | null {
  if (!taxData) return null;
  const tax = taxData.tax;
  const skip =
    taxData.isReverseCharge ||
    isNegSplitPayment(taxData) ||
    isWithholding(tax) ||
    isPensionFund(tax);
  return { key: String(!skip), include: !skip };
}

/** One aggregated value per grouping key, as pkg-tax returns it. */
export interface ItAggregatedValues<K extends ItGroupingKey> {
  readonly groupingKey: K | null;
  readonly baseAmount: number;
  readonly taxAmount: number;
  readonly rawBaseAmount?: number;
}

export interface ItTaxLineXmlValues {
  readonly aliquotaIva: number;
  readonly natura: string | null;
  readonly arrotondamento: number | null;
  readonly imponibileImporto: number;
  readonly imposta: number;
  readonly esigibilitaIva: 'S' | 'D' | 'I' | null;
  readonly riferimentoNormativo: string;
}

/**
 * _l10n_it_edi_get_tax_lines_xml_values (:589-614): one tax line per kept
 * grouping key; the rounding is the aggregated base amount minus the sum of
 * the per-line raw base amounts, dropped when zero at 8 digits.
 */
export function taxLinesXmlValues(
  baseLinesAggregatedValues: readonly {
    readonly aggregatedValues: ReadonlyMap<string | null, { readonly rawBaseAmount: number }>;
  }[],
  valuesPerGroupingKey: ReadonlyMap<string | null, ItAggregatedValues<ItTaxLineGroupingKey>>,
): ItTaxLineXmlValues[] {
  const taxLines: ItTaxLineXmlValues[] = [];
  for (const values of valuesPerGroupingKey.values()) {
    const groupingKey = values.groupingKey;
    if (!groupingKey || groupingKey.skip) continue;
    let rounding: number | null = values.baseAmount;
    for (const baseLine of baseLinesAggregatedValues) {
      const aggregated = baseLine.aggregatedValues.get(groupingKey.key);
      if (aggregated) rounding -= aggregated.rawBaseAmount;
    }
    if (floatIsZero(rounding, { precisionDigits: 8 })) rounding = null;
    taxLines.push({
      aliquotaIva: groupingKey.taxAmountField,
      natura: groupingKey.exemptReason,
      arrotondamento: rounding,
      imponibileImporto: values.baseAmount,
      imposta: values.taxAmount,
      esigibilitaIva: groupingKey.taxExigibilityCode,
      riferimentoNormativo: groupingKey.invoiceLegalNotes,
    });
  }
  return taxLines;
}

// Port of `_get_tax_totals_summary` (odoo-old/addons/account/models/account_tax.py:2771-3060) without the
// non-deductible block (#70) and the formatted strings (Odoo 20 produces none: `name` is the English
// default label and the only string work is `float_repr` for `same_tax_base`).
// Call `computeBaseLinesTaxDetails` first.
//
// Floating point: every total is a plain `+=` in Odoo's order from 0.0 (insertion order of the grouping
// keys, then line order); the subtotal base is `total base + accumulated tax`; the total amount is
// `(base + tax) + cash_rounding_base`. `float_repr` is exact (see float-repr.ts).

import { aggregateBaseLines, type GroupingFunction, type GroupingKey } from './aggregate';
import { applyCashRounding, UNTAXED_AMOUNT_LABEL } from './cash-rounding';
import { floatRepr } from './float-repr';

import type {
  BaseLineWithDetails,
  CashRoundingInput,
  CompanyInput,
  CurrencyInput,
  TaxTotalsSubtotal,
  TaxTotalsSummary,
  TaxTotalsTaxGroup,
} from './document-types';
import type { TaxGroupInput, TaxInput } from './types';

interface TaxGroupKey extends GroupingKey {
  readonly group: TaxGroupInput;
}

// `True if tax_data else None`.
const globalGroupingFunction: GroupingFunction<GroupingKey> = (_baseLine, taxData) =>
  taxData ? { key: 'taxed' } : null;

const taxGroupOf = (tax: TaxInput): TaxGroupInput => {
  if (!tax.taxGroup) throw new Error(`tax ${tax.id} has no tax group: the tax totals need one`);
  return tax.taxGroup;
};

const taxGroupGroupingFunction: GroupingFunction<TaxGroupKey> = (_baseLine, taxData) => {
  if (!taxData) return null;
  const group = taxGroupOf(taxData.tax);
  return { key: `group:${group.id}`, group };
};

const newSubtotal = (name: string): TaxTotalsSubtotal => ({
  name,
  baseAmountCurrency: 0.0,
  baseAmount: 0.0,
  taxAmountCurrency: 0.0,
  taxAmount: 0.0,
  taxGroups: [],
});

export function getTaxTotalsSummary(
  baseLines: readonly BaseLineWithDetails[],
  currency: CurrencyInput,
  company: CompanyInput,
  cashRounding?: CashRoundingInput | null,
): TaxTotalsSummary {
  for (const baseLine of baseLines) {
    if ((baseLine.specialType as string | undefined) === 'non_deductible') {
      throw new Error('non_deductible lines are not supported in the tax totals summary yet (#70)');
    }
  }
  const summary: TaxTotalsSummary = {
    currencyId: currency.id,
    currencyPd: currency.rounding,
    companyCurrencyId: company.currency.id,
    companyCurrencyPd: company.currency.rounding,
    hasTaxGroups: false,
    sameTaxBase: false,
    subtotals: [],
    baseAmountCurrency: 0.0,
    baseAmount: 0.0,
    taxAmountCurrency: 0.0,
    taxAmount: 0.0,
    totalAmountCurrency: 0.0,
    totalAmount: 0.0,
  };

  // Global tax values.
  for (const [mapKey, values] of aggregateBaseLines(baseLines, globalGroupingFunction)) {
    if (mapKey !== null) summary.hasTaxGroups = true;
    summary.baseAmountCurrency += values.totalExcludedCurrency;
    summary.baseAmount += values.totalExcluded;
    summary.taxAmountCurrency += values.taxAmountCurrency;
    summary.taxAmount += values.taxAmount;
  }

  // Tax groups, sorted by (sequence, id): a stable sort, like Python's.
  const sortedTotalPerTaxGroup = [...aggregateBaseLines(baseLines, taxGroupGroupingFunction)]
    .filter(([mapKey]) => mapKey !== null)
    .map(([, values]) => values)
    .sort((a, b) => {
      const left = a.groupingKey!.group;
      const right = b.groupingKey!.group;
      return left.sequence - right.sequence || left.id - right.id;
    });

  const encounteredBaseAmounts = new Set<string>();
  const subtotals = new Map<string, TaxTotalsSubtotal>();
  const subtotalsOrder = new Map<string, number>();
  sortedTotalPerTaxGroup.forEach((values, order) => {
    const taxGroup = values.groupingKey!.group;

    // Get all involved taxes in the tax group.
    const involvedTaxes = new Map<number, TaxInput>();
    const involvedPriceInclude = new Set<boolean>();
    for (const [, taxesData] of values.baseLineXTaxesData) {
      for (const taxData of taxesData) {
        if (!involvedTaxes.has(taxData.tax.id)) involvedTaxes.set(taxData.tax.id, taxData.tax);
        involvedPriceInclude.add(taxData.priceInclude);
      }
    }
    const amountTypes = new Set([...involvedTaxes.values()].map((tax) => tax.amountType));

    // Compute the display base amounts.
    let displayBaseAmount: number | null;
    let displayBaseAmountCurrency: number | null;
    if (amountTypes.size === 1 && amountTypes.has('fixed')) {
      displayBaseAmount = null;
      displayBaseAmountCurrency = null;
    } else if (
      amountTypes.size === 1 &&
      amountTypes.has('division') &&
      involvedPriceInclude.size === 1 &&
      involvedPriceInclude.has(true)
    ) {
      displayBaseAmount = 0.0;
      displayBaseAmountCurrency = 0.0;
      for (const [baseLine] of values.baseLineXTaxesData) {
        const details = baseLine.taxDetails;
        displayBaseAmount += details.totalExcluded + details.deltaTotalExcluded;
        displayBaseAmountCurrency +=
          details.totalExcludedCurrency + details.deltaTotalExcludedCurrency;
        for (const taxData of details.taxesData) {
          if (taxData.tax.amountType === 'division') {
            displayBaseAmountCurrency += taxData.taxAmountCurrency;
            displayBaseAmount += taxData.taxAmount;
          }
        }
      }
    } else {
      displayBaseAmount = values.baseAmount;
      displayBaseAmountCurrency = values.baseAmountCurrency;
    }

    if (displayBaseAmountCurrency !== null) {
      encounteredBaseAmounts.add(floatRepr(displayBaseAmountCurrency, currency.decimalPlaces));
    }

    // Order of the subtotals.
    const precedingSubtotal = taxGroup.precedingSubtotal || UNTAXED_AMOUNT_LABEL;
    if (!subtotalsOrder.has(precedingSubtotal)) subtotalsOrder.set(precedingSubtotal, order);

    let subtotal = subtotals.get(precedingSubtotal);
    if (!subtotal) {
      subtotal = newSubtotal(precedingSubtotal);
      subtotals.set(precedingSubtotal, subtotal);
    }
    const entry: TaxTotalsTaxGroup = {
      id: taxGroup.id,
      involvedTaxIds: [...involvedTaxes.keys()],
      taxAmountCurrency: values.taxAmountCurrency,
      taxAmount: values.taxAmount,
      baseAmountCurrency: values.baseAmountCurrency,
      baseAmount: values.baseAmount,
      displayBaseAmountCurrency,
      displayBaseAmount,
      groupName: taxGroup.name,
      groupLabel: taxGroup.posReceiptLabel || null,
    };
    subtotal.taxGroups.push(entry);
  });

  // Subtotals.
  if (subtotals.size === 0) subtotals.set(UNTAXED_AMOUNT_LABEL, newSubtotal(UNTAXED_AMOUNT_LABEL));
  const orderedSubtotals = [...subtotals].sort(
    ([a], [b]) => (subtotalsOrder.get(a) ?? 0) - (subtotalsOrder.get(b) ?? 0),
  );
  let accumulatedTaxAmountCurrency = 0.0;
  let accumulatedTaxAmount = 0.0;
  for (const [, subtotal] of orderedSubtotals) {
    subtotal.baseAmountCurrency = summary.baseAmountCurrency + accumulatedTaxAmountCurrency;
    subtotal.baseAmount = summary.baseAmount + accumulatedTaxAmount;
    for (const taxGroup of subtotal.taxGroups) {
      subtotal.taxAmountCurrency += taxGroup.taxAmountCurrency;
      subtotal.taxAmount += taxGroup.taxAmount;
      accumulatedTaxAmountCurrency += taxGroup.taxAmountCurrency;
      accumulatedTaxAmount += taxGroup.taxAmount;
    }
    summary.subtotals.push(subtotal);
  }

  applyCashRounding(summary, subtotals, baseLines, currency, company, cashRounding);

  // Subtract the cash rounding from the untaxed amounts.
  const cashRoundingBaseAmountCurrency = summary.cashRoundingBaseAmountCurrency ?? 0.0;
  const cashRoundingBaseAmount = summary.cashRoundingBaseAmount ?? 0.0;
  summary.baseAmountCurrency -= cashRoundingBaseAmountCurrency;
  summary.baseAmount -= cashRoundingBaseAmount;
  for (const subtotal of summary.subtotals) {
    subtotal.baseAmountCurrency -= cashRoundingBaseAmountCurrency;
    subtotal.baseAmount -= cashRoundingBaseAmount;
  }
  encounteredBaseAmounts.add(floatRepr(summary.baseAmountCurrency, currency.decimalPlaces));
  summary.sameTaxBase = encounteredBaseAmounts.size === 1;

  summary.totalAmountCurrency =
    summary.baseAmountCurrency + summary.taxAmountCurrency + cashRoundingBaseAmountCurrency;
  summary.totalAmount = summary.baseAmount + summary.taxAmount + cashRoundingBaseAmount;
  return summary;
}

// Shared fixtures for the Jordan totals tests: base lines with already
// computed tax details, in the shape pkg-tax produces. The values are
// transcribed from the Jordan XML test files.

import { joTaxCategoryCode, type JoTaxGroupingKey } from '@odoo/addon-l10n-jo-edi';
import type { BaseLineTaxData, BaseLineWithDetails, GroupingFunction } from '@odoo/pkg-tax';

interface TaxSpec {
  readonly id: number;
  readonly amount: number;
  readonly amountType: 'percent' | 'fixed';
  readonly baseAmountCurrency: number;
  readonly taxAmountCurrency: number;
}

/**
 * A base line with already-computed tax details, in the shape pkg-tax and the
 * account tax engine produce. The values are transcribed from the Jordan XML
 * test files, so the totals can be checked without the ORM.
 */
export function makeBaseLine(input: {
  readonly id?: number;
  readonly priceUnit: number;
  readonly quantity: number;
  readonly discount?: number;
  readonly rawTotalExcludedCurrency: number;
  readonly totalExcludedCurrency: number;
  readonly totalIncludedCurrency: number;
  readonly taxes?: readonly TaxSpec[];
}): BaseLineWithDetails {
  const taxes = input.taxes ?? [];
  return {
    id: input.id ?? 1,
    priceUnit: input.priceUnit,
    quantity: input.quantity,
    discount: input.discount ?? 0,
    taxes: [],
    currency: { id: 1, rounding: 0.001, decimalPlaces: 3 },
    rate: 1,
    taxDetails: {
      rawTotalExcludedCurrency: input.rawTotalExcludedCurrency,
      rawTotalExcluded: input.rawTotalExcludedCurrency,
      rawTotalIncludedCurrency: input.totalIncludedCurrency,
      rawTotalIncluded: input.totalIncludedCurrency,
      totalExcludedCurrency: input.totalExcludedCurrency,
      totalExcluded: input.totalExcludedCurrency,
      totalIncludedCurrency: input.totalIncludedCurrency,
      totalIncluded: input.totalIncludedCurrency,
      deltaTotalExcludedCurrency: 0,
      deltaTotalExcluded: 0,
      taxesData: taxes.map((tax): BaseLineTaxData => ({
        tax: {
          id: tax.id,
          sequence: 1,
          amount: tax.amount,
          amountType: tax.amountType,
          includeBaseAmount: false,
          repartitionLines: [],
        },
        taxes: [],
        groupTaxId: null,
        batch: [],
        priceInclude: false,
        originalPriceInclude: false,
        isReverseCharge: false,
        rawTaxAmountCurrency: tax.taxAmountCurrency,
        rawTaxAmount: tax.taxAmountCurrency,
        rawBaseAmountCurrency: tax.baseAmountCurrency,
        rawBaseAmount: tax.baseAmountCurrency,
        taxAmountCurrency: tax.taxAmountCurrency,
        taxAmount: tax.taxAmountCurrency,
        baseAmountCurrency: tax.baseAmountCurrency,
        baseAmount: tax.baseAmountCurrency,
      })),
    },
  };
}

// account_edi_xml_ubl_21_jo.py:350-370 through the base grouping key.
export const groupingFunction: GroupingFunction<JoTaxGroupingKey> = (_baseLine, taxData) => {
  if (!taxData) {
    return null;
  }
  const tax = taxData.tax;
  return {
    key: `tax-${tax.id}`,
    taxCategoryCode: joTaxCategoryCode({ amount: tax.amount, isExempt: false }),
    amount: tax.amount,
    amountType: tax.amountType,
  };
};

// type_3.xml: 10 x 100, 10% discount, 10% tax.
export function salesLine(): BaseLineWithDetails {
  return makeBaseLine({
    priceUnit: 10,
    quantity: 100,
    discount: 10,
    rawTotalExcludedCurrency: 900,
    totalExcludedCurrency: 900,
    totalIncludedCurrency: 990,
    taxes: [
      { id: 1, amount: 10, amountType: 'percent', baseAmountCurrency: 900, taxAmountCurrency: 90 },
    ],
  });
}

// type_5.xml: 100 x 1 with a fixed 10 (in base) and a 10% tax.
export function specialLine(): BaseLineWithDetails {
  return makeBaseLine({
    priceUnit: 100,
    quantity: 1,
    rawTotalExcludedCurrency: 100,
    totalExcludedCurrency: 100,
    totalIncludedCurrency: 121,
    taxes: [
      { id: 2, amount: 10, amountType: 'fixed', baseAmountCurrency: 100, taxAmountCurrency: 10 },
      { id: 1, amount: 10, amountType: 'percent', baseAmountCurrency: 110, taxAmountCurrency: 11 },
    ],
  });
}

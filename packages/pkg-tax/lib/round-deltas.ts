// Port of `_round_tax_details_tax_amounts` and `_round_tax_details_base_lines` in their default
// 'mixed' mode (odoo-old/addons/account/models/account_tax.py:1941-2148): the delta between the rounded
// document total and the sum of the rounded lines is distributed with `distributeDeltaAmountSmoothly`.
//
// Floating point: the sums are `a + b + c` left to right (not `sum()`), `currency.round(x) - total` in
// that order, `currency.is_zero` is `floatIsZero({ precisionRounding })` and the truthiness test
// `not raw_total_excluded` is `=== 0`.

import { floatIsZero } from '@odoo/pkg-currency/float-round';

import { aggregateBaseLines, amountField, type GroupingKey } from './aggregate';
import { roundWith } from './base-line-details';
import { distributeDeltaAmountSmoothly } from './distribute-delta';

import type { BaseLineTaxData, CompanyInput, CurrencyInput, WorkBaseLine } from './document-types';
import type { RoundingMode } from './hooks';

type Suffix = '' | 'Currency';
type Writable = Record<string, number>;

// Odoo mutates tax data and tax details while it distributes; the records are the work copies of
// `computeBaseLinesTaxDetails`, never the caller's input.
const writable = (record: object): Writable => record as Writable;

const isZero = (currency: CurrencyInput, value: number): boolean =>
  floatIsZero(value, { precisionRounding: currency.rounding });

const currencies = (
  currency: CurrencyInput,
  company: CompanyInput,
): readonly [suffix: Suffix, currency: CurrencyInput][] => [
  ['Currency', currency],
  ['', company.currency],
];

interface TaxGroupingKey extends GroupingKey {
  readonly currency: CurrencyInput;
  readonly priceInclude: boolean;
}

export function roundTaxDetailsTaxAmounts(
  baseLines: readonly WorkBaseLine[],
  company: CompanyInput,
  mode: RoundingMode,
): void {
  const aggregated = aggregateBaseLines<TaxGroupingKey>(baseLines, (baseLine, taxData) => {
    if (!taxData) return null;
    const priceInclude = taxData.priceInclude;
    return {
      key: [
        taxData.tax.id,
        baseLine.currency.id,
        baseLine.isRefund ?? false,
        taxData.isReverseCharge,
        priceInclude,
      ].join('|'),
      currency: baseLine.currency,
      priceInclude,
    };
  });
  for (const values of aggregated.values()) {
    const groupingKey = values.groupingKey;
    if (!groupingKey) continue;
    const { priceInclude } = groupingKey;
    const taxesData = values.baseLineXTaxesData.flatMap(([, data]) => data);
    const distribute = (
      deltaCurrency: CurrencyInput,
      delta: number,
      factorField: string,
      targetField: string,
      suffix: Suffix,
    ): void => {
      const field = `${targetField}${suffix}`;
      const amounts = distributeDeltaAmountSmoothly(
        deltaCurrency.decimalPlaces,
        delta,
        taxesData.map((taxData) => writable(taxData)[`${factorField}${suffix}`]!),
      );
      taxesData.forEach((taxData, i) => {
        writable(taxData)[field]! += amounts[i]!;
      });
    };
    for (const [suffix, deltaCurrency] of currencies(groupingKey.currency, company)) {
      const amount = (prefix: 'target' | '', field: 'taxAmount' | 'baseAmount'): number =>
        values[amountField(prefix, field, suffix)];
      // Tax amount.
      const rawTotalTaxAmount = amount('target', 'taxAmount');
      const roundedRawTotalTaxAmount = roundWith(deltaCurrency, rawTotalTaxAmount);
      const totalTaxAmount = amount('', 'taxAmount');
      const deltaTotalTaxAmount = roundedRawTotalTaxAmount - totalTaxAmount;
      if (!isZero(deltaCurrency, deltaTotalTaxAmount)) {
        distribute(deltaCurrency, deltaTotalTaxAmount, 'rawTaxAmount', 'taxAmount', suffix);
      }
      // Base amount.
      const rawTotalBaseAmount = amount('target', 'baseAmount');
      let deltaTotalBaseAmount: number;
      if ((mode === 'mixed' && priceInclude) || mode === 'included') {
        const rawTotalAmount = rawTotalBaseAmount + rawTotalTaxAmount;
        const roundedRawTotalAmount = roundWith(deltaCurrency, rawTotalAmount);
        const totalAmount = amount('', 'baseAmount') + totalTaxAmount + deltaTotalTaxAmount;
        deltaTotalBaseAmount = roundedRawTotalAmount - totalAmount;
      } else {
        deltaTotalBaseAmount =
          roundWith(deltaCurrency, rawTotalBaseAmount) - amount('', 'baseAmount');
      }
      if (!isZero(deltaCurrency, deltaTotalBaseAmount)) {
        distribute(deltaCurrency, deltaTotalBaseAmount, 'rawBaseAmount', 'baseAmount', suffix);
      }
    }
  }
}

interface LineGroupingKey extends GroupingKey {
  readonly currency: CurrencyInput;
}

export function roundTaxDetailsBaseLines(
  baseLines: readonly WorkBaseLine[],
  company: CompanyInput,
  mode: RoundingMode,
): void {
  const aggregated = aggregateBaseLines<LineGroupingKey>(baseLines, (baseLine) => ({
    key: [baseLine.currency.id, baseLine.isRefund ?? false].join('|'),
    currency: baseLine.currency,
  }));
  for (const values of aggregated.values()) {
    // Mode 'mixed': price-included rounding unless a taxed amount of the group is price excluded.
    let included = true;
    for (const [baseLine, taxesData] of mode === 'mixed' ? values.baseLineXTaxesData : []) {
      const excluded = taxesData.some(
        (taxData: BaseLineTaxData) =>
          !taxData.priceInclude &&
          (!isZero(baseLine.currency, taxData.taxAmountCurrency) ||
            !isZero(company.currency, taxData.taxAmount)),
      );
      if (excluded) {
        included = false;
        break;
      }
    }
    const currency = values.groupingKey!.currency;
    for (const [suffix, deltaCurrency] of currencies(currency, company)) {
      const amount = (prefix: 'target' | '', field: 'taxAmount' | 'totalExcluded'): number =>
        values[amountField(prefix, field, suffix)];
      let deltaTotalExcluded: number;
      let factorField: 'rawTotalExcluded' | 'rawTotalIncluded';
      if (!included) {
        // Price-excluded rounding.
        const rawTotalExcluded = amount('target', 'totalExcluded');
        if (rawTotalExcluded === 0) continue;
        deltaTotalExcluded =
          roundWith(deltaCurrency, rawTotalExcluded) - amount('', 'totalExcluded');
        factorField = 'rawTotalExcluded';
      } else {
        // Price-included rounding.
        const rawTotalIncluded = amount('target', 'totalExcluded') + amount('target', 'taxAmount');
        if (rawTotalIncluded === 0) continue;
        const totalIncluded = amount('', 'totalExcluded') + amount('', 'taxAmount');
        deltaTotalExcluded = roundWith(deltaCurrency, rawTotalIncluded) - totalIncluded;
        factorField = 'rawTotalIncluded';
      }
      const amountsToDistribute = distributeDeltaAmountSmoothly(
        deltaCurrency.decimalPlaces,
        deltaTotalExcluded,
        values.baseLineXTaxesData.map(
          ([baseLine]) => writable(baseLine.taxDetails)[`${factorField}${suffix}`]!,
        ),
      );
      values.baseLineXTaxesData.forEach(([baseLine], i) => {
        writable(baseLine.taxDetails)[`deltaTotalExcluded${suffix}`]! += amountsToDistribute[i]!;
      });
    }
  }
}

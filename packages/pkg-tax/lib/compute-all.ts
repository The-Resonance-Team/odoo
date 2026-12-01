// Port of Odoo 20 `account.tax.compute_all` for percent, division and fixed taxes, price included
// or excluded, with `round_per_line` in one currency. Groups, `include_base_amount` and
// `is_base_affected` are supported.
// Source: odoo-old/addons/account/models/account_tax.py
//   compute_all :4872-4989, _get_tax_details :1142-1340, _flatten_taxes_and_sort_them :877,
//   _batch_for_taxes_computation :927, _propagate_extra_taxes_base :981, _eval_tax_amount_* :1089-1140,
//   and of _add_accounting_data_to_base_line_tax_details :2470-2515 the single 100% repartition line.
//
// Floating point: the operation order below is Odoo's, so doubles are bit-identical.
// Every rounding goes through floatRound and every Python `sum()` through pythonSum (compensated
// since Python 3.12). Do not reorder sums or products, and keep the `+ 0` terms: in IEEE, -0 + 0 is
// +0, exactly as in Python.

import { floatRound } from '@odoo/pkg-currency/float-round';

import { isPriceIncluded } from './is-price-included';
import { batchTaxes, flattenTaxesAndSort } from './flatten-and-batch';
import { pythonSum } from './python-sum';
import { repartitionAmount } from './repartition';

import type { ComputeAllInput, ComputeAllResult, SpecialMode, TaxData, TaxInput } from './types';

const DEFAULT_PRECISION_ROUNDING = 0.01;

interface WorkingTax {
  readonly tax: TaxInput;
  readonly batch: readonly TaxInput[];
  readonly priceInclude: boolean;
  readonly originalPriceInclude: boolean;
  extraBaseForTax: number;
  extraBaseForBase: number;
  taxAmount?: number;
  base?: number;
}

export function computeAll(input: ComputeAllInput): ComputeAllResult {
  const precisionRounding = input.precisionRounding ?? DEFAULT_PRECISION_ROUNDING;
  const specialMode: SpecialMode = input.specialMode ?? false;
  const documentTaxMode = input.documentTaxMode;
  const excluded = new Set(input.excludedTaxIds ?? []);
  if (input.roundingMethod !== undefined && input.roundingMethod !== 'round_per_line') {
    throw new Error(`pkg-tax supports only round_per_line, not ${input.roundingMethod} (#69)`);
  }

  const { sorted, groupPerTax } = flattenTaxesAndSort(input.taxes);
  const sortedTaxes = sorted.filter((tax) => !excluded.has(tax.id));
  const batchPerTax = batchTaxes(sortedTaxes, specialMode, input);

  const taxesData = new Map<number, WorkingTax>();
  for (const tax of sortedTaxes) {
    taxesData.set(tax.id, {
      tax,
      batch: batchPerTax.get(tax.id)!,
      priceInclude: isPriceIncluded(tax, documentTaxMode, specialMode),
      originalPriceInclude: isPriceIncluded(tax, documentTaxMode),
      extraBaseForTax: 0.0,
      extraBaseForBase: 0.0,
    });
  }
  const data = (tax: TaxInput): WorkingTax => taxesData.get(tax.id)!;

  // `raw_base = quantity * price_unit`, then float_round for round_per_line. The discount factor
  // `1 - 0 / 100.0` is exactly 1.0, so the price unit is not multiplied by it.
  const rawBase = floatRound(input.quantity * input.priceUnit, { precisionRounding });

  // `_propagate_extra_taxes_base`. `before` and `after` are the taxes outside the batch of `tax`, on
  // each side of it in evaluation order. Propagation only changes `extraBase*`, never the batches.
  const propagate = (tax: TaxInput): void => {
    const current = data(tax);
    const batch = new Set(current.batch);
    const after: TaxInput[] = [];
    for (const other of [...sortedTaxes].reverse()) {
      if (batch.has(other)) break;
      after.push(other);
    }
    const before: TaxInput[] = [];
    for (const other of sortedTaxes) {
      if (batch.has(other)) break;
      before.push(other);
    }
    const affected = (other: TaxInput): boolean => other.isBaseAffected ?? true;
    const addExtraBase = (other: TaxInput, sign: number): void => {
      const otherData = data(other);
      const taxAmount = current.taxAmount!;
      if (otherData.taxAmount === undefined) otherData.extraBaseForTax += sign * taxAmount;
      otherData.extraBaseForBase += sign * taxAmount;
    };
    if (current.originalPriceInclude) {
      if (specialMode === false || specialMode === 'total_included') {
        for (const other of after) {
          if (!tax.includeBaseAmount || !affected(other)) addExtraBase(other, -1);
        }
        for (const other of before) addExtraBase(other, -1);
      } else if (tax.includeBaseAmount) {
        for (const other of after) if (affected(other)) addExtraBase(other, 1);
      }
    } else if (specialMode === false || specialMode === 'total_excluded') {
      if (tax.includeBaseAmount) {
        for (const other of after) if (affected(other)) addExtraBase(other, 1);
      }
    } else {
      if (!tax.includeBaseAmount) for (const other of after) addExtraBase(other, -1);
      for (const other of before) addExtraBase(other, -1);
    }
  };

  const evaluate = (
    tax: TaxInput,
    amountOf: (current: WorkingTax, base: number) => number | undefined,
  ): void => {
    const current = data(tax);
    if (current.taxAmount !== undefined) return;
    // Odoo evaluates on `raw_base + extra_base_for_tax`; the `+ 0.0` also turns -0 into +0.
    const amount = amountOf(current, rawBase + current.extraBaseForTax);
    if (amount === undefined) return;
    current.taxAmount = floatRound(amount, { precisionRounding });
    propagate(tax);
  };

  const batchPercentage = (current: WorkingTax): number =>
    // Python `sum` in batch order, then `/ 100.0`.
    pythonSum(current.batch.map((member) => member.amount)) / 100.0;

  // Fixed taxes first, in reverse order: `sign * quantity * amount`, left to right.
  for (const tax of [...sortedTaxes].reverse()) {
    evaluate(tax, (current) => {
      if (current.tax.amountType !== 'fixed') return undefined;
      const sign = input.priceUnit < 0.0 ? -1 : 1;
      return sign * input.quantity * current.tax.amount;
    });
  }

  // Then price-included taxes in reverse order.
  for (const tax of [...sortedTaxes].reverse()) {
    if (!data(tax).priceInclude) continue;
    evaluate(tax, (current, base) => {
      if (current.tax.amountType === 'percent') {
        const totalPercentage = batchPercentage(current);
        const toPriceExcludedFactor = totalPercentage !== -1 ? 1 / (1 + totalPercentage) : 0.0;
        return (base * toPriceExcludedFactor * current.tax.amount) / 100.0;
      }
      if (current.tax.amountType === 'division') return (base * current.tax.amount) / 100.0;
      return undefined;
    });
  }

  // Then price-excluded taxes in the normal order.
  for (const tax of sortedTaxes) {
    if (data(tax).priceInclude) continue;
    evaluate(tax, (current, base) => {
      if (current.tax.amountType === 'percent') return (base * current.tax.amount) / 100.0;
      if (current.tax.amountType === 'division') {
        const totalPercentage = batchPercentage(current);
        const inclBaseMultiplicator = totalPercentage === 1.0 ? 1.0 : 1 - totalPercentage;
        return (base * current.tax.amount) / 100.0 / inclBaseMultiplicator;
      }
      return undefined;
    });
  }

  // Base amounts, in reverse order.
  for (const tax of [...sortedTaxes].reverse()) {
    const current = data(tax);
    if (current.taxAmount === undefined) continue;
    let totalTaxAmount = pythonSum(current.batch.map((member) => data(member).taxAmount!));
    // `total_tax_amount += sum(<reverse-charge amounts>)`: an empty sum is the int 0, which turns -0 into +0.
    totalTaxAmount += 0;
    let base = rawBase + current.extraBaseForBase;
    if (current.priceInclude && specialMode !== 'total_excluded') base -= totalTaxAmount;
    current.base = base;
  }

  const results: TaxData[] = sortedTaxes.map((tax) => {
    const current = data(tax);
    return {
      taxId: tax.id,
      groupTaxId: groupPerTax.get(tax.id) ?? null,
      baseAmount: current.base!,
      taxAmount: repartitionAmount(current.taxAmount!, precisionRounding),
      priceInclude: current.originalPriceInclude,
    };
  });

  let totalExcluded: number;
  let totalIncluded: number;
  const first = results[0];
  if (first) {
    totalExcluded = first.baseAmount;
    // `_get_tax_details` sums the tax amounts before repartition.
    totalIncluded = totalExcluded + pythonSum(sortedTaxes.map((tax) => data(tax).taxAmount!));
  } else {
    totalExcluded = totalIncluded = rawBase;
  }

  // compute_all rounds both totals with `currency.round` (context round_base defaults to True).
  return {
    totalExcluded: floatRound(totalExcluded, { precisionRounding }),
    totalIncluded: floatRound(totalIncluded, { precisionRounding }),
    taxesData: results,
  };
}

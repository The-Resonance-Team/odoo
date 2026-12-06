// Port of Odoo 20 `account.tax._get_tax_details` for percent, division and fixed taxes, price included
// or excluded, with `round_per_line` or `round_globally`. Groups, `include_base_amount` and
// `is_base_affected` are supported. The totals are not rounded (`compute_all` and
// `_add_tax_details_in_base_line` do that).
// Source: odoo-old/addons/account/models/account_tax.py
//   _get_tax_details :1142-1340, _flatten_taxes_and_sort_them :877,
//   _batch_for_taxes_computation :927, _propagate_extra_taxes_base :981, _eval_tax_amount_* :1089-1140.
//
// Floating point: the operation order below is Odoo's, so doubles are bit-identical.
// Every rounding goes through floatRound and every Python `sum()` through pythonSum (compensated
// since Python 3.12). Do not reorder sums or products, and keep the `+ 0` terms: in IEEE, -0 + 0 is
// +0, exactly as in Python.

import { floatRound } from '@odoo/pkg-currency/float-round';

import { isPriceIncluded } from './is-price-included';
import { optionLineFilter } from './tax-option-effects';
import { FormulaEvaluationError } from './formula/errors';
import { prepareFormulas } from './formula-pass';
import { batchTaxes, flattenTaxesAndSort } from './flatten-and-batch';
import { hasNegativeFactor } from './repartition-lines';
import { pythonSum } from './python-sum';

import type { TaxDetails, TaxDetailsTaxData } from './document-types';
import type { ComputeAllInput, SpecialMode, TaxInput } from './types';

const DEFAULT_PRECISION_ROUNDING = 0.01;

interface WorkingTax {
  readonly tax: TaxInput;
  readonly batch: readonly TaxInput[];
  readonly priceInclude: boolean;
  readonly originalPriceInclude: boolean;
  /** `tax.has_negative_factor`: the tax also has a reverse-charge entry. */
  readonly hasNegativeFactor: boolean;
  /** `reverse_charge_taxes_data[tax.id]['tax_amount']`. */
  reverseTaxAmount?: number;
  /** The amount came from a formula as a Python `int` or `bool` (it matters only for the sign of zero). */
  amountIsInt?: boolean;
  extraBaseForTax: number;
  extraBaseForBase: number;
  taxAmount?: number;
  base?: number;
  taxes?: readonly TaxInput[];
}

export function getTaxDetails(input: ComputeAllInput): TaxDetails {
  const precisionRounding = input.precisionRounding ?? DEFAULT_PRECISION_ROUNDING;
  const specialMode: SpecialMode = input.specialMode ?? false;
  const documentTaxMode = input.documentTaxMode;
  const excluded = new Set(input.excludedTaxIds ?? []);
  const optionFilter = optionLineFilter(input.enabledOptions ?? [], {
    calculateWithholdingTaxes: input.calculateWithholdingTaxes,
  });
  const roundPerLine = input.roundingMethod === 'round_per_line';

  const { sorted, groupPerTax } = flattenTaxesAndSort(input.taxes);
  const sortedTaxes = sorted.filter((tax) => !excluded.has(tax.id) && optionFilter(tax));
  const batchPerTax = batchTaxes(sortedTaxes, specialMode, input);

  const taxesData = new Map<number, WorkingTax>();
  for (const tax of sortedTaxes) {
    taxesData.set(tax.id, {
      tax,
      batch: batchPerTax.get(tax.id)!,
      priceInclude: isPriceIncluded(tax, documentTaxMode, specialMode),
      originalPriceInclude: isPriceIncluded(tax, documentTaxMode),
      hasNegativeFactor: hasNegativeFactor(tax),
      extraBaseForTax: 0.0,
      extraBaseForBase: 0.0,
    });
  }
  const data = (tax: TaxInput): WorkingTax => taxesData.get(tax.id)!;

  // `raw_base = quantity * price_unit`, rounded with float_round only for round_per_line.
  const unroundedBase = input.quantity * input.priceUnit;
  const rawBase = roundPerLine ? floatRound(unroundedBase, { precisionRounding }) : unroundedBase;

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
    current.taxAmount = roundPerLine ? floatRound(amount, { precisionRounding }) : amount;
    // The reverse-charge entry takes the negated amount after `round_per_line` rounding: 0.0 becomes -0.0.
    // A formula's int stays an int under `round_globally`: `-0` of an int is `0`, not `-0.0`.
    if (current.hasNegativeFactor) {
      current.reverseTaxAmount =
        !roundPerLine && current.amountIsInt && amount === 0 ? 0 : -current.taxAmount;
    }
    propagate(tax);
  };

  const batchPercentage = (current: WorkingTax): number =>
    // Python `sum` in batch order, then `/ 100.0`.
    pythonSum(current.batch.map((member) => member.amount)) / 100.0;

  const evaluateFormula = prepareFormulas(sortedTaxes, input);

  // Fixed taxes first, in reverse order: `sign * quantity * amount`, left to right. A `code` tax is
  // evaluated here too (`_eval_tax_amount_fixed_amount` of `account_tax_python`), on `raw_base + extra_base_for_tax`.
  for (const tax of [...sortedTaxes].reverse()) {
    evaluate(tax, (current, base) => {
      if (current.tax.amountType === 'code') {
        const result = evaluateFormula(current.tax, base);
        current.amountIsInt = result?.isInt;
        return result?.value;
      }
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

  // Base amounts and subsequent taxes, in reverse order.
  const subsequentTaxes: TaxInput[] = [];
  for (const tax of [...sortedTaxes].reverse()) {
    const current = data(tax);
    if (current.taxAmount === undefined) continue;
    // A `code` tax that gave None sits in the batch of one that did not: Odoo's `taxes_data[...]['tax_amount']` is a KeyError.
    if (current.batch.some((member) => data(member).taxAmount === undefined)) {
      throw new FormulaEvaluationError('key_error', { key: 'tax_amount' });
    }
    let totalTaxAmount = pythonSum(current.batch.map((member) => data(member).taxAmount!));
    // `total_tax_amount += sum(<reverse-charge amounts of the batch>)`: an empty sum is the int 0, which
    // turns -0 into +0.
    totalTaxAmount += pythonSum(
      current.batch
        .filter((member) => data(member).hasNegativeFactor)
        .map((m) => data(m).reverseTaxAmount!),
    );
    let base = rawBase + current.extraBaseForBase;
    if (current.priceInclude && specialMode !== 'total_excluded') base -= totalTaxAmount;
    current.base = base;
    current.taxes = tax.includeBaseAmount ? [...subsequentTaxes] : [];
    if (tax.isBaseAffected ?? true) subsequentTaxes.push(tax);
  }

  // `taxes_data_list`: the entry of each tax, followed by its reverse-charge entry. The reverse entry is a
  // copy of the tax data taken before any amount exists, with the negated amount and the same base.
  const results: TaxDetailsTaxData[] = sortedTaxes.flatMap((tax) => {
    const current = data(tax);
    if (current.taxAmount === undefined) return []; // a `code` tax that gave None: `'tax_amount' in tax_data`
    const entry: TaxDetailsTaxData = {
      tax,
      taxes: current.taxes!,
      groupTaxId: groupPerTax.get(tax.id) ?? null,
      batch: current.batch,
      baseAmount: current.base!,
      taxAmount: current.taxAmount!,
      priceInclude: current.priceInclude,
      originalPriceInclude: current.originalPriceInclude,
      isReverseCharge: false,
    };
    return current.hasNegativeFactor
      ? [entry, { ...entry, taxAmount: current.reverseTaxAmount!, isReverseCharge: true }]
      : [entry];
  });

  const first = results[0];
  if (!first) return { totalExcluded: rawBase, totalIncluded: rawBase, taxesData: results };
  const totalExcluded = first.baseAmount;
  // `sum(tax_data['tax_amount'] ...)` over every entry, reverse charge included, then added to the base.
  const totalIncluded = totalExcluded + pythonSum(results.map((r) => r.taxAmount));
  return { totalExcluded, totalIncluded, taxesData: results };
}

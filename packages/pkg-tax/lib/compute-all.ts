// Port of Odoo 20 `account.tax.compute_all` for percent, division and fixed taxes, price included
// or excluded, with `round_per_line` in one currency. Flat tax lists; no `include_base_amount`.
// Source: odoo-old/addons/account/models/account_tax.py
//   compute_all :4872-4989, _get_tax_details :1142-1340, _flatten_taxes_and_sort_them :877,
//   _batch_for_taxes_computation :927, _propagate_extra_taxes_base :981 (branches that do not
//   depend on include_base_amount), _eval_tax_amount_* :1089-1140.
//
// Floating point: the operation order below is Odoo's, so doubles are bit-identical.
// Every rounding goes through floatRound. Do not reorder sums or products, and keep the
// `+ 0` terms: in IEEE, -0 + 0 is +0, exactly as in Python.

import { floatRound } from '@odoo/pkg-currency/float-round';

import { isPriceIncluded } from './is-price-included';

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

function assertSupported(tax: TaxInput): void {
  // `amountType` is checked at run time as well: JS callers can pass a group.
  const amountType: string = tax.amountType;
  if (amountType === 'group') {
    throw new Error(`pkg-tax does not support group taxes yet (tax ${tax.id}, #68)`);
  }
  if (amountType !== 'percent' && amountType !== 'division' && amountType !== 'fixed') {
    throw new Error(`pkg-tax does not support amount type ${amountType} (tax ${tax.id})`);
  }
  if (tax.includeBaseAmount) {
    throw new Error(`pkg-tax does not support include_base_amount yet (tax ${tax.id}, #68)`);
  }
  if (tax.hasNegativeFactor) {
    throw new Error(`pkg-tax does not support reverse-charge taxes yet (tax ${tax.id}, #70)`);
  }
}

// sort_key in `_flatten_taxes_and_sort_them`: (sequence, id).
function bySequenceThenId(a: TaxInput, b: TaxInput): number {
  return a.sequence - b.sequence || a.id - b.id;
}

// `_batch_for_taxes_computation`: walks the sorted taxes in reverse and groups neighbours of the same
// amount type (and the same price-included mode, unless a special mode is set). The batch lists its
// taxes in that reverse order, which is the order Odoo sums their percentages in.
function batchTaxes(
  sortedTaxes: readonly TaxInput[],
  specialMode: SpecialMode,
  input: ComputeAllInput,
): Map<number, readonly TaxInput[]> {
  const batchPerTax = new Map<number, readonly TaxInput[]>();
  let batch: TaxInput[] = [];
  const flush = (): void => {
    for (const batchTax of batch) batchPerTax.set(batchTax.id, batch);
  };
  for (const tax of [...sortedTaxes].reverse()) {
    const first = batch[0];
    if (first) {
      // The include_base_amount terms of `same_batch` are all true while no tax has it.
      const sameBatch =
        tax.amountType === first.amountType &&
        (specialMode !== false ||
          isPriceIncluded(tax, input.documentTaxMode) ===
            isPriceIncluded(first, input.documentTaxMode));
      if (!sameBatch) {
        flush();
        batch = [];
      }
    }
    batch.push(tax);
  }
  flush();
  return batchPerTax;
}

export function computeAll(input: ComputeAllInput): ComputeAllResult {
  const precisionRounding = input.precisionRounding ?? DEFAULT_PRECISION_ROUNDING;
  const specialMode: SpecialMode = input.specialMode ?? false;
  const documentTaxMode = input.documentTaxMode;
  const excluded = new Set(input.excludedTaxIds ?? []);
  if (input.roundingMethod !== undefined && input.roundingMethod !== 'round_per_line') {
    throw new Error(`pkg-tax supports only round_per_line, not ${input.roundingMethod} (#69)`);
  }
  for (const tax of input.taxes) assertSupported(tax);

  const sortedTaxes = [...input.taxes]
    .sort(bySequenceThenId)
    .filter((tax) => !excluded.has(tax.id));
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

  // `_propagate_extra_taxes_base` for taxes without include_base_amount. `before` and `after` are
  // the taxes outside the batch of `tax`, on each side of it in evaluation order.
  const propagate = (tax: TaxInput): void => {
    const current = data(tax);
    const batch = new Set(current.batch);
    const addExtraBase = (other: TaxInput, sign: number): void => {
      const otherData = data(other);
      const taxAmount = current.taxAmount!;
      if (otherData.taxAmount === undefined) otherData.extraBaseForTax += sign * taxAmount;
      otherData.extraBaseForBase += sign * taxAmount;
    };
    const subtractsFromOthers = current.originalPriceInclude
      ? specialMode !== 'total_excluded'
      : specialMode === 'total_included';
    if (!subtractsFromOthers) return;
    // get_tax_after: the sorted list in reverse, up to the first tax of the batch.
    for (const other of [...sortedTaxes].reverse()) {
      if (batch.has(other)) break;
      addExtraBase(other, -1);
    }
    // get_tax_before: the sorted list, up to the first tax of the batch.
    for (const other of sortedTaxes) {
      if (batch.has(other)) break;
      addExtraBase(other, -1);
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
    // Python `sum` from int 0 in batch order, then `/ 100.0`.
    current.batch.reduce((sum, member) => sum + member.amount, 0) / 100.0;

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
    let totalTaxAmount = current.batch.reduce((sum, member) => sum + data(member).taxAmount!, 0);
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
      baseAmount: current.base!,
      // The trailing `+ 0` is Odoo's `tax_rep_data[...] += amounts_to_distribute`
      // (account_tax.py:2490-2510), which turns -0 into +0 in the amount compute_all returns.
      taxAmount: current.taxAmount! + 0,
      priceInclude: current.originalPriceInclude,
    };
  });

  let totalExcluded: number;
  let totalIncluded: number;
  const first = results[0];
  if (first) {
    totalExcluded = first.baseAmount;
    // Python sum() starts from the int 0 and adds left to right.
    totalIncluded = totalExcluded + results.reduce((sum, item) => sum + item.taxAmount, 0);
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

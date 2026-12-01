// Ordering and batching of `_get_tax_details` (odoo-old/addons/account/models/account_tax.py):
// _flatten_taxes_and_sort_them :877-903 and _batch_for_taxes_computation :927-979.

import { isPriceIncluded } from './is-price-included';

import type { ComputeAllInput, GroupTaxInput, SpecialMode, TaxInput } from './types';

function assertSupported(tax: TaxInput): void {
  // `amountType` is checked at run time as well: JS callers can pass any string.
  const amountType: string = tax.amountType;
  if (amountType === 'group') {
    throw new Error(`Nested group of taxes are not allowed (tax ${tax.id})`);
  }
  if (amountType !== 'percent' && amountType !== 'division' && amountType !== 'fixed') {
    throw new Error(`pkg-tax does not support amount type ${amountType} (tax ${tax.id})`);
  }
  if (tax.hasNegativeFactor) {
    throw new Error(`pkg-tax does not support reverse-charge taxes yet (tax ${tax.id}, #70)`);
  }
}

// sort_key in `_flatten_taxes_and_sort_them`: (sequence, id).
function bySequenceThenId(
  a: { readonly sequence: number; readonly id: number },
  b: { readonly sequence: number; readonly id: number },
): number {
  return a.sequence - b.sequence || a.id - b.id;
}

// `_flatten_taxes_and_sort_them`: a group is replaced by its sorted children. Like Odoo's recordset
// union (`|=`), a tax id appears once, at its first position. `group_per_tax` is set for every child,
// so a child in two groups reports the last group in sort order.
export function flattenTaxesAndSort(taxes: readonly (TaxInput | GroupTaxInput)[]): {
  sorted: TaxInput[];
  groupPerTax: Map<number, number>;
} {
  const sorted: TaxInput[] = [];
  const seen = new Set<number>();
  const groupPerTax = new Map<number, number>();
  const add = (tax: TaxInput): void => {
    assertSupported(tax);
    if (seen.has(tax.id)) return;
    seen.add(tax.id);
    sorted.push(tax);
  };
  for (const tax of [...taxes].sort(bySequenceThenId)) {
    if (tax.amountType === 'group') {
      for (const child of [...tax.children].sort(bySequenceThenId)) {
        add(child);
        groupPerTax.set(child.id, tax.id);
      }
    } else {
      add(tax);
    }
  }
  return { sorted, groupPerTax };
}

// `_batch_for_taxes_computation`: walks the sorted taxes in reverse and groups neighbours of the same
// amount type, the same price-included mode (unless a special mode is set) and the same include_base_amount. The batch lists its
// taxes in that reverse order, which is the order Odoo sums their percentages in.
export function batchTaxes(
  sortedTaxes: readonly TaxInput[],
  specialMode: SpecialMode,
  input: ComputeAllInput,
): Map<number, readonly TaxInput[]> {
  const batchPerTax = new Map<number, readonly TaxInput[]>();
  let batch: TaxInput[] = [];
  let previousIsBaseAffected = false;
  const flush = (): void => {
    for (const batchTax of batch) batchPerTax.set(batchTax.id, batch);
  };
  for (const tax of [...sortedTaxes].reverse()) {
    const first = batch[0];
    if (first) {
      const sameBatch =
        tax.amountType === first.amountType &&
        (specialMode !== false ||
          isPriceIncluded(tax, input.documentTaxMode) ===
            isPriceIncluded(first, input.documentTaxMode)) &&
        tax.includeBaseAmount === first.includeBaseAmount &&
        ((tax.includeBaseAmount && !previousIsBaseAffected) || !tax.includeBaseAmount);
      if (!sameBatch) {
        flush();
        batch = [];
      }
    }
    previousIsBaseAffected = tax.isBaseAffected ?? true;
    batch.push(tax);
  }
  flush();
  return batchPerTax;
}

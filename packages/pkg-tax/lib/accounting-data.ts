// Port of `_add_accounting_data_to_base_line_tax_details` (odoo-old/addons/account/models/account_tax.py
// :2413-2565) for one base line, without the grouping keys: the repartition lines of every tax data, their
// amounts in both currencies with the rounding delta distributed over them, and the tags.
// A cash-basis tax (`on_payment`) contributes no tags unless `include_caba_tags`, and its lines go to the
// transition account (`getAmlTargetTaxAccount`) unless `include_caba_tags` forces the exigibility.
//
// Floating point: the operation order below is Odoo's.
// - A repartition amount is `round(amount * factor * sign)`, left to right, with `factor = factor_percent / 100.0`
//   and `sign` the float 1.0 or -1.0. Only floatRound rounds.
// - The totals of the repartition amounts are plain `+=` from 0.0 in line order (not `sum()`), and the delta
//   is `target - total`.
// - The delta goes to the lines sorted by `(-abs(currency amount), -abs(company amount))`, a stable sort,
//   with `distributeDeltaAmountSmoothly` (negative factors not allowed); each result is added with `+=`.
//   The lines keep their own order in the output. `x + 0.0` turns -0 into +0, exactly as in Python.

import { floatRound } from '@odoo/pkg-currency/float-round';

import { distributeDeltaAmountSmoothly } from './distribute-delta';
import { isTruthyId } from './grouping-keys';
import {
  getAmlTargetTaxAccount,
  getTaxTags,
  isOnInvoice,
  repartitionLinesOf,
  unionTags,
  type RepartitionLine,
} from './repartition-lines';

import type { TaxDetailsTaxData } from './document-types';
import type { OpaqueId } from './types';

/**
 * The four amounts of a tax data that the repartition reads. `compute_all` and a document read different
 * keys of `tax_data` (`compute_all_use_raw_base_lines`), so the caller picks them.
 */
export interface AmountSources {
  /** The amount multiplied by each factor, in the line currency. */
  readonly currencyAmount: number;
  /** The amount multiplied by each factor, rounded in the company currency. */
  readonly companyAmount: number;
  /** The amount the currency-side repartition amounts must add up to. */
  readonly currencyTarget: number;
  /** The amount the company-side repartition amounts must add up to. */
  readonly companyTarget: number;
}

export interface AccountingEntry {
  readonly data: Pick<TaxDetailsTaxData, 'tax' | 'isReverseCharge'>;
  readonly sources: AmountSources;
}

export interface AccountingOptions {
  readonly isRefund: boolean;
  /** `include_caba_tags`. */
  readonly includeCabaTags: boolean;
  /** `product.account_tag_ids`. */
  readonly productTagIds: readonly OpaqueId[];
  readonly currencyRounding: number;
  readonly companyRounding: number;
  /** `base_line['account_id']`: the account of a repartition line that has none. Null in `compute_all`. */
  readonly baseAccountId: OpaqueId | null;
}

/** One element of `tax_reps_data`. */
export interface TaxRepData {
  readonly rep: RepartitionLine;
  taxAmountCurrency: number;
  taxAmount: number;
  readonly account: OpaqueId | null;
  tagIds: readonly OpaqueId[];
}

export interface AccountingResult {
  /** `base_line['tax_tag_ids']`. */
  readonly baseTags: readonly OpaqueId[];
  /** One list of repartition entries per entry passed in, in the same order. */
  readonly repsData: readonly (readonly TaxRepData[])[];
}

/** `res.currency.decimal_places` (res_currency.py:243-247). */
export function decimalPlacesOf(rounding: number): number {
  return rounding > 0 && rounding < 1 ? Math.ceil(Math.log10(1 / rounding)) : 0;
}

// `key=lambda ...: -abs(x)`: ascending on the negated absolute value, i.e. descending on the absolute value.
const compareDescending = (a: number, b: number): number => (a > b ? -1 : a < b ? 1 : 0);

function repAmounts(entry: AccountingEntry, options: AccountingOptions): TaxRepData[] {
  const { data, sources } = entry;
  const { tax } = data;
  const reps = repartitionLinesOf(tax, options.isRefund, 'tax').filter((line) =>
    data.isReverseCharge ? line.factor < 0.0 : line.factor >= 0.0,
  );
  const sign = data.isReverseCharge ? -1.0 : 1.0;

  const total = { currency: 0.0, company: 0.0 };
  const repsData: TaxRepData[] = reps.map((rep) => {
    const target = getAmlTargetTaxAccount(rep, tax, options.includeCabaTags);
    const repData: TaxRepData = {
      rep,
      taxAmountCurrency: floatRound(sources.currencyAmount * rep.factor * sign, {
        precisionRounding: options.currencyRounding,
      }),
      taxAmount: floatRound(sources.companyAmount * rep.factor * sign, {
        precisionRounding: options.companyRounding,
      }),
      account: isTruthyId(target) ? target : options.baseAccountId,
      tagIds: [],
    };
    total.currency += repData.taxAmountCurrency;
    total.company += repData.taxAmount;
    return repData;
  });

  // Distribute the delta over the lines, biggest amounts first (a stable sort, like Python's).
  const sorted = [...repsData].sort(
    (a, b) =>
      compareDescending(Math.abs(a.taxAmountCurrency), Math.abs(b.taxAmountCurrency)) ||
      compareDescending(Math.abs(a.taxAmount), Math.abs(b.taxAmount)),
  );
  const currencyDelta = distributeDeltaAmountSmoothly(
    decimalPlacesOf(options.currencyRounding),
    sources.currencyTarget - total.currency,
    sorted.map((r) => r.taxAmountCurrency),
  );
  sorted.forEach((r, i) => {
    r.taxAmountCurrency += currencyDelta[i]!;
  });
  const companyDelta = distributeDeltaAmountSmoothly(
    decimalPlacesOf(options.companyRounding),
    sources.companyTarget - total.company,
    sorted.map((r) => r.taxAmount),
  );
  sorted.forEach((r, i) => {
    r.taxAmount += companyDelta[i]!;
  });
  return repsData;
}

export function addAccountingData(
  entries: readonly AccountingEntry[],
  options: AccountingOptions,
): AccountingResult {
  const { isRefund, productTagIds, includeCabaTags } = options;
  const countsTags = (tax: Parameters<typeof isOnInvoice>[0]): boolean =>
    includeCabaTags || isOnInvoice(tax);

  // Tags on the base line: the product tags, then the base tags of every tax that is not a reverse entry.
  let baseTags = unionTags(productTagIds);
  const repsData = entries.map((entry) => {
    if (!entry.data.isReverseCharge && countsTags(entry.data.tax)) {
      baseTags = unionTags(baseTags, getTaxTags(entry.data.tax, isRefund, 'base'));
    }
    return repAmounts(entry, options);
  });

  // Tags of each repartition line, last tax first: the base tags of the later taxes that are base
  // affected join the lines of a tax that includes its base amount. The map keeps insertion order.
  const subsequentTags = new Map<number, readonly OpaqueId[]>();
  for (let i = entries.length - 1; i >= 0; i -= 1) {
    const { tax } = entries[i]!.data;
    for (const repData of repsData[i]!) {
      const lists: (readonly OpaqueId[])[] = [productTagIds];
      if (countsTags(tax)) lists.push(repData.rep.tagIds);
      if (tax.includeBaseAmount) {
        for (const [otherTaxId, tags] of subsequentTags)
          if (tax.id !== otherTaxId) lists.push(tags);
      }
      repData.tagIds = unionTags(...lists);
    }
    if ((tax.isBaseAffected ?? true) && countsTags(tax)) {
      subsequentTags.set(
        tax.id,
        unionTags(subsequentTags.get(tax.id) ?? [], getTaxTags(tax, isRefund, 'base')),
      );
    }
  }
  return { baseTags, repsData };
}

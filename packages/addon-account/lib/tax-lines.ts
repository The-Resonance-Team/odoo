// Tax-line generation: the pure part of account.move._sync_tax_lines that turns
// the pkg-tax accounting data into journal items (account_tax.py:3103-3200
// _prepare_tax_lines). No tax math is reimplemented here: the rounded details and
// the accounting grouping keys come from pkg-tax's computeBaseLinesTaxDetails and
// addAccountingDataInBaseLinesTaxDetails.
//
// Out of scope (ORM wiring): matching existing tax lines to update or delete them,
// creating or unlinking account.move.line rows, and the grouping-key field
// conversion of the ORM cache.

import { isCurrencyZero } from '@odoo/pkg-currency';
import { addAccountingDataInBaseLinesTaxDetails, computeBaseLinesTaxDetails } from '@odoo/pkg-tax';

import type {
  BaseLineInput,
  BaseLineWithDetails,
  CompanyInput,
  OpaqueId,
  TaxOptionContext,
  TaxOptionId,
  TaxRepGroupingKey,
} from '@odoo/pkg-tax';

export interface MoveLineTaxLinesOptions {
  /** `include_caba_tags`: a cash-basis tax contributes its tags and own account. */
  readonly includeCabaTags?: boolean;
  /** `account.tax.name` by tax id, for the generated line name. */
  readonly taxNames?: ReadonlyMap<number, string>;
  /** `base_line['manual_tax_line_name']` by base line id; wins over taxNames. */
  readonly manualTaxLineNames?: ReadonlyMap<number, string>;
  /** Currency rounding by id, in addition to the currencies carried by the base lines. */
  readonly currencyRounding?: ReadonlyMap<number, number>;
  /** `base_line['sign']` by base line id; Odoo's default is 1. */
  readonly signs?: ReadonlyMap<number, number>;
  /** Tax options (ADR 0012); the US zero-line option keeps zero tax lines of US taxes. */
  readonly taxOptions?: {
    readonly enabledOptions?: Iterable<TaxOptionId>;
    readonly optionContext?: TaxOptionContext;
  };
}

/** One aggregated tax journal item, before the ORM adds move_id and display_type. */
export interface MoveLineTaxLine {
  readonly groupingKey: TaxRepGroupingKey;
  readonly name: string;
  readonly taxBaseAmount: number;
  readonly amountCurrency: number;
  readonly balance: number;
}

/** The base-line values _prepare_tax_lines writes back. */
export interface MoveLineBaseUpdate {
  readonly baseLineId: number;
  readonly taxTagIds: readonly OpaqueId[];
  readonly amountCurrency: number;
  readonly balance: number;
}

export interface MoveLineTaxLinesResult {
  readonly taxLines: readonly MoveLineTaxLine[];
  readonly baseLines: readonly MoveLineBaseUpdate[];
  /** The rounded and accounting-enriched base lines. */
  readonly accountedBaseLines: readonly BaseLineWithDetails[];
}

/**
 * Rounds the base lines, adds the accounting data to their tax details, and
 * aggregates every repartition entry by its accounting grouping key into a tax
 * line. A tax line whose amounts are both zero is dropped unless its grouping
 * key keeps zero lines.
 */
export function computeMoveLineTaxLines(
  baseLines: readonly BaseLineInput[],
  company: CompanyInput,
  options: MoveLineTaxLinesOptions = {},
): MoveLineTaxLinesResult {
  const rounded = computeBaseLinesTaxDetails(baseLines, company, options.taxOptions);
  const accounted = addAccountingDataInBaseLinesTaxDetails(rounded, company, {
    includeCabaTags: options.includeCabaTags ?? false,
    ...options.taxOptions,
  });

  const roundingByCurrency = new Map<number, number>();
  for (const line of baseLines) roundingByCurrency.set(line.currency.id, line.currency.rounding);
  for (const [id, rounding] of options.currencyRounding ?? []) roundingByCurrency.set(id, rounding);
  const roundingOf = (currencyId: number): number => {
    const rounding = roundingByCurrency.get(currencyId);
    if (rounding === undefined) throw new Error(`no rounding for currency ${currencyId}`);
    return rounding;
  };

  interface Accumulator {
    readonly groupingKey: TaxRepGroupingKey;
    readonly name: string;
    taxBaseAmount: number;
    amountCurrency: number;
    balance: number;
  }
  const byKey = new Map<string, Accumulator>();
  const baseLinesToUpdate: MoveLineBaseUpdate[] = [];
  for (const baseLine of accounted) {
    const sign = options.signs?.get(baseLine.id) ?? 1;
    const details = baseLine.taxDetails;
    baseLinesToUpdate.push({
      baseLineId: baseLine.id,
      taxTagIds: baseLine.taxTagIds ?? [],
      amountCurrency: sign * (details.totalExcludedCurrency + details.deltaTotalExcludedCurrency),
      balance: sign * (details.totalExcluded + details.deltaTotalExcluded),
    });
    for (const taxData of details.taxesData) {
      for (const repData of taxData.taxRepsData ?? []) {
        const key = repData.groupingKey.key;
        let accumulator = byKey.get(key);
        if (!accumulator) {
          accumulator = {
            groupingKey: repData.groupingKey,
            name:
              options.manualTaxLineNames?.get(baseLine.id) ??
              options.taxNames?.get(taxData.tax.id) ??
              '',
            taxBaseAmount: 0.0,
            amountCurrency: 0.0,
            balance: 0.0,
          };
          byKey.set(key, accumulator);
        }
        accumulator.taxBaseAmount += sign * taxData.baseAmount;
        accumulator.amountCurrency += sign * repData.taxAmountCurrency;
        accumulator.balance += sign * repData.taxAmount;
      }
    }
  }

  const taxLines: MoveLineTaxLine[] = [];
  for (const line of byKey.values()) {
    const keep =
      line.groupingKey.keepZeroLine ||
      !isCurrencyZero(line.amountCurrency, roundingOf(line.groupingKey.currencyId)) ||
      !isCurrencyZero(line.balance, company.currency.rounding);
    if (keep) taxLines.push(line);
  }
  return { taxLines, baseLines: baseLinesToUpdate, accountedBaseLines: accounted };
}

/**
 * The withholding-line grouping key and diff of
 * `account.withholding.line._get_grouping_key` and
 * `_prepare_withholding_lines_commands`
 * (models/account_withholding_line.py:440-537).
 *
 * The tax math and the per-group aggregation are `@odoo/pkg-tax`'s; this
 * module only defines the withholding grouping function and turns the
 * aggregated values into create/update/delete commands. ORM commands and field
 * assignment are out of scope.
 */

import { aggregateBaseLines, computeBaseLinesTaxDetails } from '@odoo/pkg-tax';

import type {
  AnalyticDistribution,
  BaseLineInput,
  CompanyInput,
  GroupingFunction,
  OpaqueId,
} from '@odoo/pkg-tax';

/** The fields of `_get_grouping_key` (models/account_withholding_line.py:440-451). */
export interface WithholdingGroupingKeyFields {
  /** `line.name` or the tax name the grouping function uses. */
  readonly name: string | null;
  readonly analyticDistribution: AnalyticDistribution | null;
  readonly accountId: OpaqueId | null;
  readonly taxId: number | null;
  /** `skip`: true for a non-withholding tax, whose lines are not managed. */
  readonly skip: boolean;
  readonly currencyId: number | null;
}

/** A grouping key with its canonical encoding, comparable by value like Odoo's frozendict. */
export interface WithholdingGroupingKey extends WithholdingGroupingKeyFields {
  readonly key: string;
}

const distributionKey = (distribution: AnalyticDistribution | null): unknown =>
  distribution === null
    ? null
    : Object.entries(distribution).sort(([left], [right]) => (left < right ? -1 : 1));

/** Encodes every field of the key; the encoding is the equality Odoo gets from frozendict. */
export function withholdingGroupingKey(
  fields: WithholdingGroupingKeyFields,
): WithholdingGroupingKey {
  return {
    ...fields,
    key: JSON.stringify([
      fields.name,
      distributionKey(fields.analyticDistribution),
      fields.accountId,
      fields.taxId,
      fields.skip,
      fields.currencyId,
    ]),
  };
}

/** One existing withholding line, as the diff reads it. */
export interface ExistingWithholdingLine {
  readonly id: number;
  readonly groupingKey: WithholdingGroupingKeyFields;
}

/** The source amounts written on a withholding line. */
export interface WithholdingSourceAmounts {
  readonly sourceBaseAmountCurrency: number;
  readonly sourceBaseAmount: number;
  readonly sourceTaxAmountCurrency: number;
  readonly sourceTaxAmount: number;
}

/** Values of `Command.create` (models/account_withholding_line.py:519-530). */
export interface WithholdingLineCreateValues extends WithholdingSourceAmounts {
  readonly name: string | null;
  readonly taxId: number;
  readonly analyticDistribution: AnalyticDistribution | null;
  readonly accountId: OpaqueId | null;
  readonly sourceTaxId: number;
  readonly sourceCurrencyId: number | null;
}

/** A `Command` on the withholding line one2many. */
export type WithholdingCommand =
  | { readonly type: 'create'; readonly values: WithholdingLineCreateValues }
  | { readonly type: 'update'; readonly id: number; readonly values: WithholdingSourceAmounts }
  | { readonly type: 'delete'; readonly id: number };

/** Input of `prepareWithholdingLinesCommands`. */
export interface PrepareWithholdingLinesCommandsValues {
  /** The tax base lines of the documents (pkg-tax base line shape). */
  readonly baseLines: readonly BaseLineInput[];
  readonly company: CompanyInput;
  readonly existingLines: readonly ExistingWithholdingLine[];
  /** `company.withholding_tax_base_account_id`. */
  readonly withholdingBaseAccountId: number | null;
  /** `account.tax.name` by tax id. */
  readonly taxNames?: ReadonlyMap<number, string>;
  /**
   * `base_line['manual_tax_line_name']` by base line id. Presence of the id
   * (even with a null value) mirrors `dict.get`'s "key exists" behavior.
   */
  readonly manualTaxLineNames?: ReadonlyMap<number, string | null>;
}

/**
 * `_prepare_withholding_lines_commands`
 * (models/account_withholding_line.py:453-537): the document's base lines are
 * recomputed with the withholding taxes included, aggregated per withholding
 * grouping key, and diffed against the existing lines. A key with several
 * existing lines keeps the first and deletes the rest; a key that disappeared
 * deletes all its lines. Non-withholding grouping keys (skip) are left alone,
 * but they still count as present for the deletion diff, as in Odoo.
 */
export function prepareWithholdingLinesCommands(
  values: PrepareWithholdingLinesCommandsValues,
): readonly WithholdingCommand[] {
  const prepared = values.baseLines.map((baseLine) => ({
    ...baseLine,
    calculateWithholdingTaxes: true,
  }));
  const computed = computeBaseLinesTaxDetails(prepared, values.company, {
    enabledOptions: ['withholding-taxes-excluded-from-totals'],
    optionContext: { calculateWithholdingTaxes: true },
  });

  const groupingFunction: GroupingFunction<WithholdingGroupingKey> = (baseLine, taxData) => {
    if (!taxData) return null;
    const accountId = values.withholdingBaseAccountId ?? baseLine.accountId ?? null;
    const tax = taxData.tax;
    const name = values.manualTaxLineNames?.has(baseLine.id)
      ? (values.manualTaxLineNames.get(baseLine.id) ?? null)
      : (values.taxNames?.get(tax.id) ?? null);
    // Note: keep this aligned with _get_grouping_key.
    return withholdingGroupingKey({
      name,
      analyticDistribution: baseLine.analyticDistribution ?? null,
      accountId,
      taxId: tax.id,
      skip: tax.isWithholdingTax !== true,
      currencyId: baseLine.currency.id,
    });
  };
  const aggregated = aggregateBaseLines(computed, groupingFunction);

  const existingMap = new Map<string, ExistingWithholdingLine[]>();
  for (const line of values.existingLines) {
    const key = withholdingGroupingKey(line.groupingKey).key;
    const group = existingMap.get(key);
    if (group) group.push(line);
    else existingMap.set(key, [line]);
  }

  const commands: WithholdingCommand[] = [];
  const presentKeys = new Set<string>();
  for (const [key, aggregate] of aggregated) {
    if (key === null) continue;
    presentKeys.add(key);
    const groupingKey = aggregate.groupingKey;
    if (!groupingKey || groupingKey.skip) continue;

    const existing = existingMap.get(key);
    let kept: ExistingWithholdingLine | undefined;
    if (existing && existing.length > 1) {
      for (const line of existing.slice(1)) commands.push({ type: 'delete', id: line.id });
      kept = existing[0];
    } else {
      kept = existing?.[0];
    }

    const amounts: WithholdingSourceAmounts = {
      sourceBaseAmountCurrency: aggregate.baseAmountCurrency,
      sourceBaseAmount: aggregate.baseAmount,
      sourceTaxAmountCurrency: -aggregate.taxAmountCurrency,
      sourceTaxAmount: -aggregate.taxAmount,
    };
    if (kept) {
      commands.push({ type: 'update', id: kept.id, values: amounts });
    } else {
      commands.push({
        type: 'create',
        values: {
          name: groupingKey.name,
          taxId: groupingKey.taxId!,
          analyticDistribution: groupingKey.analyticDistribution,
          accountId: groupingKey.accountId,
          ...amounts,
          sourceTaxId: groupingKey.taxId!,
          sourceCurrencyId: groupingKey.currencyId,
        },
      });
    }
  }

  for (const [key, lines] of existingMap) {
    if (presentKeys.has(key)) continue;
    for (const line of lines) commands.push({ type: 'delete', id: line.id });
  }
  return commands;
}

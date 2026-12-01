// Port of `_aggregate_base_line_tax_details`, `_aggregate_base_lines_tax_details` and
// `_aggregate_base_lines_aggregated_values` (odoo-old/addons/account/models/account_tax.py:2566-2770),
// without manual amounts (global discount and down payment are not ported, so Odoo's `None`).
//
// Floating point: Odoo adds with `+=`, never with `sum()`, so every accumulator here is a plain `+=` in
// Odoo's order: tax data order within a line, base line order, then grouping-key order. Accumulators
// start at 0.0, which turns -0 into +0. The grouping key is a frozendict in Odoo (equal by value); here
// the function supplies a `key` string that must contain every field it groups by.

import type { BaseLineTaxData, BaseLineWithDetails } from './document-types';

type Prefix = '' | 'raw' | 'target';
type Field = 'baseAmount' | 'taxAmount' | 'totalExcluded';
type Suffix = '' | 'Currency';
type Named<P extends string, F extends string> = P extends '' ? F : `${P}${Capitalize<F>}`;
/** `baseAmount`, `rawTaxAmountCurrency`, `targetTotalExcluded`, ... the 18 float fields of Odoo's values. */
export type AmountField = `${Named<Prefix, Field>}${Suffix}`;
export type AmountValues = Record<AmountField, number>;

const PREFIXES: readonly Prefix[] = ['', 'raw', 'target'];
const FIELDS: readonly Field[] = ['baseAmount', 'taxAmount', 'totalExcluded'];
const SUFFIXES: readonly Suffix[] = ['Currency', ''];

export function amountField(prefix: Prefix, field: Field, suffix: Suffix): AmountField {
  const name = prefix === '' ? field : `${prefix}${field[0]!.toUpperCase()}${field.slice(1)}`;
  return `${name}${suffix}` as AmountField;
}

const ALL_FIELDS: readonly AmountField[] = PREFIXES.flatMap((prefix) =>
  FIELDS.flatMap((field) => SUFFIXES.map((suffix) => amountField(prefix, field, suffix))),
);

/** What a grouping function returns: equal `key` means equal grouping key. `null` is Odoo's `None`. */
export interface GroupingKey {
  readonly key: string;
}
export type GroupingFunction<K extends GroupingKey> = (
  baseLine: BaseLineWithDetails,
  taxData: BaseLineTaxData | null,
) => K | null;

export interface LineAggregate<K extends GroupingKey> extends AmountValues {
  readonly groupingKey: K | null;
  readonly taxesData: BaseLineTaxData[];
}

export interface DocumentAggregate<K extends GroupingKey> extends AmountValues {
  groupingKey: K | null;
  baseLineXTaxesData: [BaseLineWithDetails, BaseLineTaxData[]][];
}

// `tax_amount_to_propagate[tax]`: a `defaultdict(float)`, so a missing field reads as 0.0.
type Propagated = Partial<Record<AmountField, number>>;

// Reads a numeric field of a tax data or tax details record by its computed name.
const read = (record: object, field: string): number => (record as Record<string, number>)[field]!;

const emptyAmounts = (): AmountValues =>
  Object.fromEntries(ALL_FIELDS.map((field) => [field, 0.0])) as AmountValues;

/**
 * Aggregates the tax details of one base line by the grouping function. A line without taxes calls the
 * function with `null` tax data. Call `computeBaseLinesTaxDetails` first.
 */
export function aggregateBaseLineTaxDetails<K extends GroupingKey>(
  baseLine: BaseLineWithDetails,
  groupingFunction: GroupingFunction<K>,
): Map<string | null, LineAggregate<K>> {
  const valuesPerGroupingKey = new Map<string | null, LineAggregate<K>>();
  const details = baseLine.taxDetails;
  const taxAmountToPropagate = new Map<number, Propagated>();
  const propagatedOf = (taxId: number): Propagated => {
    let entry = taxAmountToPropagate.get(taxId);
    if (!entry) {
      entry = {};
      taxAmountToPropagate.set(taxId, entry);
    }
    return entry;
  };

  // If there are no taxes, the grouping function gets null.
  const taxesOrNull: (BaseLineTaxData | null)[] =
    details.taxesData.length > 0 ? [...details.taxesData] : [null];
  for (const taxData of taxesOrNull) {
    const groupingKey = groupingFunction(baseLine, taxData);
    const mapKey = groupingKey === null ? null : groupingKey.key;
    let values = valuesPerGroupingKey.get(mapKey);
    if (!values) {
      const created: AmountValues & { groupingKey: K | null; taxesData: BaseLineTaxData[] } = {
        ...emptyAmounts(),
        groupingKey,
        taxesData: [],
      };
      values = created;
      valuesPerGroupingKey.set(mapKey, values);
      for (const suffix of SUFFIXES) {
        const excludedRoundedField = amountField('', 'totalExcluded', suffix);
        const excludedRawField = amountField('raw', 'totalExcluded', suffix);
        const deltaField =
          suffix === 'Currency' ? 'deltaTotalExcludedCurrency' : 'deltaTotalExcluded';
        let excludedRoundedAmount = read(details, excludedRoundedField) + read(details, deltaField);
        let excludedRawAmount = read(details, excludedRawField);
        if (taxData) {
          const propagated = propagatedOf(taxData.tax.id);
          excludedRoundedAmount += propagated[excludedRoundedField] ?? 0.0;
          excludedRawAmount += propagated[excludedRawField] ?? 0.0;
        }
        created[excludedRoundedField] = excludedRoundedAmount;
        created[excludedRawField] = excludedRawAmount;
        created[amountField('target', 'totalExcluded', suffix)] = excludedRawAmount;
        if (taxData) {
          const rawBase = read(taxData, amountField('raw', 'baseAmount', suffix));
          created[amountField('', 'baseAmount', suffix)] = read(
            taxData,
            amountField('', 'baseAmount', suffix),
          );
          created[amountField('raw', 'baseAmount', suffix)] = rawBase;
          created[amountField('target', 'baseAmount', suffix)] = rawBase;
        } else {
          created[amountField('', 'baseAmount', suffix)] = excludedRoundedAmount;
          created[amountField('raw', 'baseAmount', suffix)] = excludedRawAmount;
          created[amountField('target', 'baseAmount', suffix)] = excludedRawAmount;
        }
        created[amountField('', 'taxAmount', suffix)] = 0.0;
        created[amountField('raw', 'taxAmount', suffix)] = 0.0;
        created[amountField('target', 'taxAmount', suffix)] = 0.0;
      }
    }

    if (taxData) {
      // The amount that the taxes after an `include_base_amount` tax must add to their base.
      for (const tax of taxData.taxes) {
        const propagated = propagatedOf(tax.id);
        propagated.rawTotalExcluded = (propagated.rawTotalExcluded ?? 0.0) + taxData.rawTaxAmount;
        propagated.rawTotalExcludedCurrency =
          (propagated.rawTotalExcludedCurrency ?? 0.0) + taxData.rawTaxAmountCurrency;
        propagated.totalExcluded = (propagated.totalExcluded ?? 0.0) + taxData.taxAmount;
        propagated.totalExcludedCurrency =
          (propagated.totalExcludedCurrency ?? 0.0) + taxData.taxAmountCurrency;
      }
      for (const suffix of SUFFIXES) {
        const rounded = amountField('', 'taxAmount', suffix);
        const raw = amountField('raw', 'taxAmount', suffix);
        values[rounded] += read(taxData, rounded);
        values[raw] += read(taxData, raw);
        values[amountField('target', 'taxAmount', suffix)] += read(taxData, raw);
      }
      values.taxesData.push(taxData);
    }
  }
  return valuesPerGroupingKey;
}

/**
 * Aggregates the per-line values for the whole document: `+=` per field in line order, then in the
 * line's grouping-key order, from 0.0.
 */
export function aggregateBaseLines<K extends GroupingKey>(
  baseLines: readonly BaseLineWithDetails[],
  groupingFunction: GroupingFunction<K>,
): Map<string | null, DocumentAggregate<K>> {
  const perLine = baseLines.map(
    (baseLine) => [baseLine, aggregateBaseLineTaxDetails(baseLine, groupingFunction)] as const,
  );
  const valuesPerGroupingKey = new Map<string | null, DocumentAggregate<K>>();
  for (const [baseLine, aggregatedValues] of perLine) {
    for (const [mapKey, values] of aggregatedValues) {
      let aggValues = valuesPerGroupingKey.get(mapKey);
      if (!aggValues) {
        aggValues = { ...emptyAmounts(), groupingKey: values.groupingKey, baseLineXTaxesData: [] };
        valuesPerGroupingKey.set(mapKey, aggValues);
      }
      for (const field of ALL_FIELDS) aggValues[field] += values[field];
      aggValues.groupingKey = values.groupingKey;
      aggValues.baseLineXTaxesData.push([baseLine, values.taxesData]);
    }
  }
  return valuesPerGroupingKey;
}

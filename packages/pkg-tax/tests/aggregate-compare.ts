// Comparator for the aggregate vectors (version 5) captured from Odoo 20 (scripts/capture-aggregate.py): the
// document tax details, the accounting data of every base line and the aggregates by accounting grouping key.
// Every number is compared with Object.is and every id list as an ordered array.
import {
  addAccountingDataInBaseLinesTaxDetails,
  aggregateBaseLines,
  computeBaseLinesTaxDetails,
  type AnalyticDistribution,
  type BaseLineInput,
  type BaseLineTaxData,
  type BaseLineWithDetails,
  type OpaqueId,
  type TaxRepGroupingKey,
} from '@odoo/pkg-tax';

import { toAccountingTax, type AccountingTax } from './accounting-compare';
import { show } from './vector-compare';

import type { DocumentCase, LineOutput, TaxDataOutput } from './document-compare';

type GroupingKeyOutput = {
  -readonly [K in keyof Omit<TaxRepGroupingKey, 'key'>]: TaxRepGroupingKey[K];
};

interface TaxRepDataOutput {
  taxRepartitionLineId: number;
  taxAmountCurrency: number;
  taxAmount: number;
  account: OpaqueId | null;
  taxes: number[];
  taxTags: OpaqueId[];
  groupingKey: GroupingKeyOutput;
}

interface AggregateLineOutput extends Omit<LineOutput, 'taxesData'> {
  taxTagIds: OpaqueId[];
  taxesData: (TaxDataOutput & { taxRepsData: TaxRepDataOutput[] })[];
}

interface AggregatedOutput {
  groupingKey: GroupingKeyOutput | null;
  amounts: Record<string, number>;
  /** `[base line id, tax ids of the aggregated tax data]` per base line. */
  lines: [number, number[]][];
}

export interface AggregateCase {
  name: string;
  input: Pick<DocumentCase['input'], 'currency' | 'company' | 'companyPriceInclude'> & {
    includeCabaTags: boolean;
    lines: {
      id: number;
      priceUnit: number;
      quantity: number;
      discount: number;
      isRefund: boolean;
      partnerId: OpaqueId | null;
      accountId: OpaqueId | null;
      analyticDistribution: AnalyticDistribution | null;
      productTagIds: OpaqueId[];
      taxes: AccountingTax[];
    }[];
  };
  output: {
    error?: string;
    lines?: AggregateLineOutput[];
    aggregated?: { first: AggregatedOutput[]; last: AggregatedOutput[] };
  };
}

export interface AggregateFile {
  version: number;
  kind: string;
  scope: string;
  oracle: Record<string, unknown>;
  generator: { name: string; seed: number; cases: number };
  cases: AggregateCase[];
}

export const AGGREGATE_VERSION = 5;

export function runAggregateDocument(aggregateCase: AggregateCase): BaseLineWithDetails[] {
  const { input } = aggregateCase;
  const baseLines: BaseLineInput[] = input.lines.map((line) => ({
    ...line,
    taxes: line.taxes.map((tax) => toAccountingTax(tax, input.companyPriceInclude)),
    currency: input.currency,
    rate: 1.0,
  }));
  const company = {
    currency: input.company.currency,
    taxCalculationRoundingMethod: input.company.taxCalculationRoundingMethod,
  };
  return addAccountingDataInBaseLinesTaxDetails(
    computeBaseLinesTaxDetails(baseLines, company),
    company,
    { includeCabaTags: input.includeCabaTags },
  );
}

// The grouping functions of the capture: the key of the first, or the last, repartition line of a tax data.
const byRep =
  (pick: (reps: NonNullable<BaseLineTaxData['taxRepsData']>) => TaxRepGroupingKey | undefined) =>
  (_baseLine: BaseLineWithDetails, taxData: BaseLineTaxData | null): TaxRepGroupingKey | null =>
    (taxData?.taxRepsData && pick(taxData.taxRepsData)) || null;
const GROUPINGS = {
  first: byRep((reps) => reps[0]?.groupingKey),
  last: byRep((reps) => reps.at(-1)?.groupingKey),
};

const keyFields = (key: TaxRepGroupingKey | null): GroupingKeyOutput | null => {
  if (!key) return null;
  const { key: _ignored, ...fields } = key;
  return fields;
};

/** One line per differing value, `case path: expected X, got Y`; empty when everything matches. */
export function compareAggregateCase(aggregateCase: AggregateCase): string[] {
  const { name, output } = aggregateCase;
  let result: BaseLineWithDetails[];
  try {
    result = runAggregateDocument(aggregateCase);
  } catch (error) {
    if (output.error !== undefined) return [];
    return [`${name}: pkg-tax threw "${(error as Error).message}", Odoo returned values`];
  }
  if (output.error !== undefined)
    return [`${name}: Odoo raised ${output.error}, pkg-tax returned values`];
  const diffs: string[] = [];
  const num = (path: string, expected: number, got: number | undefined): void => {
    if (!Object.is(expected, got))
      diffs.push(
        `${name} ${path}: expected ${show(expected)}, got ${got === undefined ? 'nothing' : show(got)}`,
      );
  };
  const same = (path: string, expected: unknown, got: unknown): void => {
    if (JSON.stringify(expected) !== JSON.stringify(got))
      diffs.push(
        `${name} ${path}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(got)}`,
      );
  };
  // Every number of a recorded object against the same key of the computed one; other keys as JSON.
  const record = (path: string, want: object, got: object, skip: readonly string[] = []): void => {
    for (const [key, value] of Object.entries(want)) {
      if (skip.includes(key)) continue;
      const other = (got as Record<string, unknown>)[key];
      if (typeof value === 'number') num(`${path}.${key}`, value, other as number);
      else same(`${path}.${key}`, value, other);
    }
  };
  const ids = (taxes: readonly { id: number }[]): number[] => taxes.map((t) => t.id);

  same('lines.length', output.lines!.length, result.length);
  output.lines!.forEach((want, i) => {
    const line = result[i];
    if (!line) return;
    const path = `lines[${i}]`;
    record(path, want, line.taxDetails, ['taxesData', 'taxTagIds']);
    same(`${path}.taxTagIds`, want.taxTagIds, line.taxTagIds);
    same(`${path}.taxesData.length`, want.taxesData.length, line.taxDetails.taxesData.length);
    want.taxesData.forEach((wantData, j) => {
      const data = line.taxDetails.taxesData[j];
      if (!data) return;
      const at = `${path}.taxesData[${j}]`;
      record(at, { ...wantData, taxId: undefined }, data, [
        'taxId',
        'taxes',
        'batch',
        'taxRepsData',
      ]);
      same(`${at}.taxId`, wantData.taxId, data.tax.id);
      same(`${at}.taxes`, wantData.taxes, ids(data.taxes));
      same(`${at}.batch`, wantData.batch, ids(data.batch));
      const reps = data.taxRepsData ?? [];
      same(`${at}.taxRepsData.length`, wantData.taxRepsData.length, reps.length);
      wantData.taxRepsData.forEach((wantRep, k) => {
        const rep = reps[k];
        if (!rep) return;
        const repPath = `${at}.taxRepsData[${k}]`;
        same(`${repPath}.taxRepartitionLineId`, wantRep.taxRepartitionLineId, rep.rep.id);
        num(`${repPath}.taxAmountCurrency`, wantRep.taxAmountCurrency, rep.taxAmountCurrency);
        num(`${repPath}.taxAmount`, wantRep.taxAmount, rep.taxAmount);
        same(`${repPath}.account`, wantRep.account, rep.account);
        same(`${repPath}.taxes`, wantRep.taxes, ids(rep.taxes));
        same(`${repPath}.taxTags`, wantRep.taxTags, rep.taxTags);
        same(`${repPath}.groupingKey`, wantRep.groupingKey, keyFields(rep.groupingKey));
      });
    });
  });

  for (const [label, grouping] of Object.entries(GROUPINGS)) {
    const want = output.aggregated![label as keyof typeof GROUPINGS];
    const got = [...aggregateBaseLines(result, grouping).values()];
    same(`aggregated.${label}.length`, want.length, got.length);
    want.forEach((wantValues, i) => {
      const values = got[i];
      if (!values) return;
      const path = `aggregated.${label}[${i}]`;
      same(`${path}.groupingKey`, wantValues.groupingKey, keyFields(values.groupingKey));
      record(`${path}.amounts`, wantValues.amounts, values);
      same(
        `${path}.lines`,
        wantValues.lines,
        values.baseLineXTaxesData.map(([baseLine, taxesData]) => [
          baseLine.id,
          ids(taxesData.map((d) => d.tax)),
        ]),
      );
    });
  }
  return diffs;
}

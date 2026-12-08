// Loading the captured vector files and bit-level helpers for the differential tests.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { AccountingFile } from './accounting-compare';
import type { AggregateFile } from './aggregate-compare';
import type { FposMappingFile } from './fpos-mapping-compare';
import type { FposMatchingFile } from './fpos-matching-compare';
import type { DocumentVectorFile } from './document-compare';
import type { VectorFile } from './vector-compare';

export const vectorsDir = join(import.meta.dir, 'vectors');
// Version 3 files hold whole documents and are read by document-compare.ts, not by the compute_all loop.
export const documentFiles = [
  'round-globally.json',
  'multi-currency.json',
  'tax-totals.json',
  'cash-rounding.json',
];
// Version 4 files hold compute_all results with repartition lines, read by accounting-compare.ts.
export const accountingFiles = [
  'repartition.json',
  'reverse-charge.json',
  'tags.json',
  'cash-basis.json',
];
// Version 5 files hold documents with accounting data and aggregates, read by aggregate-compare.ts.
export const aggregateFiles = ['aggregate.json'];
// Version 6 files hold fiscal position cases, read by fpos-mapping-compare.ts and fpos-matching-compare.ts.
export const fposFiles = ['fpos-mapping.json', 'fpos-matching.json'];
// Version 7 and 8 files hold formula checks and evaluations (account_tax_python), read by formula-compare.ts and formula-eval-compare.ts.
export const formulaFiles = ['formula-check.json', 'formula-eval.json'];
// Version 1 tax-option files have their own differential tests for the corresponding seams.
export const taxOptionFiles = [
  'tax-options-us.json',
  'tax-options-withholding.json',
  'tax-options-pt.json',
  'tax-options-ar.json',
];
export const files = readdirSync(vectorsDir)
  .filter(
    (name) =>
      name.endsWith('.json') &&
      ![
        ...documentFiles,
        ...accountingFiles,
        ...aggregateFiles,
        ...fposFiles,
        ...formulaFiles,
        ...taxOptionFiles,
      ].includes(name),
  )
  .sort();

const f64 = new Float64Array(1);
const i64 = new BigInt64Array(f64.buffer);

/** The raw bit pattern of a double as a signed 64-bit integer. */
export function bitsOf(value: number): bigint {
  f64[0] = value;
  return i64[0]!;
}

/** The next representable double in magnitude: always exactly one ulp from `value` (finite, not the largest). */
export function nextAwayFromZero(value: number): number {
  i64[0] = bitsOf(value) + 1n;
  return f64[0]!;
}

export function load(name: string): VectorFile {
  return JSON.parse(readFileSync(join(vectorsDir, name), 'utf8')) as VectorFile;
}

export function loadDocument(name: string): DocumentVectorFile {
  return JSON.parse(readFileSync(join(vectorsDir, name), 'utf8')) as DocumentVectorFile;
}

export type Case = VectorFile['cases'][number];
type Tax = Case['input']['taxes'][number];
export const groupsOf = (c: Case): Tax[] => c.input.taxes.filter((t) => t.amountType === 'group');
export const leavesOf = (c: Case): Tax[] =>
  c.input.taxes.flatMap((t) => (t.amountType === 'group' ? (t.children ?? []) : [t]));
export const priceOf = (c: Case): number => c.input.baseLine.priceUnit;

export function loadAccounting(name: string): AccountingFile {
  return JSON.parse(readFileSync(join(vectorsDir, name), 'utf8')) as AccountingFile;
}

export function loadAggregate(name: string): AggregateFile {
  return JSON.parse(readFileSync(join(vectorsDir, name), 'utf8')) as AggregateFile;
}

export function loadFposMapping(name: string): FposMappingFile {
  return JSON.parse(readFileSync(join(vectorsDir, name), 'utf8')) as FposMappingFile;
}

export function loadFposMatching(name: string): FposMatchingFile {
  return JSON.parse(readFileSync(join(vectorsDir, name), 'utf8')) as FposMatchingFile;
}

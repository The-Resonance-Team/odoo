// Comparison of the fiscal position mapping vectors (scripts/capture-fpos-mapping.py) with the port.
// Exact: ids are symbolic strings, lists are compared in order, maps by key with their lists in order.
import {
  computeAccountMap,
  computeTaxMap,
  mapAccount,
  mapTax,
} from '@odoo/pkg-tax/fiscal-position';

export const FPOS_VERSION = 6;

type Id = string;
export type FposHeader = {
  version: number;
  kind: string;
  scope: string;
  oracle: {
    odoo: string;
    commit: string;
    modules: string[];
    demoData: boolean;
    dockerImageId: string;
    imageInputsSha256: string;
  };
  generator: { name: string; seed: number; cases: number };
};

export type TaxMapCase = {
  name: string;
  input: {
    fiscalPosition: { id: Id; taxMap: Record<Id, Id[]> } | null;
    destTaxes: { id: Id; originalTaxIds: Id[] }[];
    taxes: { id: Id; fiscalPositionIds: Id[] }[];
  };
  output: { computedTaxMap: Record<Id, Id[]>; taxIds: Id[] };
};

export type AccountMapCase = {
  name: string;
  input: {
    fiscalPosition: { id: Id; accountMap: Record<Id, Id> } | null;
    lines: { srcId: Id; destId: Id }[];
    accounts: (Id | null)[];
  };
  output: { computedAccountMap: Record<Id, Id>; accountIds: (Id | null)[] };
};

export type FposMappingCase = TaxMapCase | AccountMapCase;
export type FposMappingFile = FposHeader & { cases: FposMappingCase[] };

export const isTaxCase = (c: FposMappingCase): c is TaxMapCase => 'destTaxes' in c.input;

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const sortedEntries = <T>(record: Record<Id, T>): [Id, T][] =>
  Object.entries(record).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

function compareTaxCase(c: TaxMapCase): string[] {
  const diffs: string[] = [];
  const computed = Object.fromEntries(computeTaxMap(c.input.destTaxes));
  if (!same(sortedEntries(computed), sortedEntries(c.output.computedTaxMap))) {
    diffs.push(
      `computeTaxMap: ${JSON.stringify(computed)} != ${JSON.stringify(c.output.computedTaxMap)}`,
    );
  }
  const position = c.input.fiscalPosition && {
    id: c.input.fiscalPosition.id,
    taxMap: new Map(Object.entries(c.input.fiscalPosition.taxMap)),
  };
  const ids = mapTax(position, c.input.taxes);
  if (!same(ids, c.output.taxIds)) {
    diffs.push(`mapTax: ${JSON.stringify(ids)} != ${JSON.stringify(c.output.taxIds)}`);
  }
  return diffs;
}

function compareAccountCase(c: AccountMapCase): string[] {
  const diffs: string[] = [];
  const computed = Object.fromEntries(computeAccountMap(c.input.lines));
  if (!same(sortedEntries(computed), sortedEntries(c.output.computedAccountMap))) {
    diffs.push(
      `computeAccountMap: ${JSON.stringify(computed)} != ${JSON.stringify(c.output.computedAccountMap)}`,
    );
  }
  const position = c.input.fiscalPosition && {
    accountMap: new Map(Object.entries(c.input.fiscalPosition.accountMap)),
  };
  const ids = c.input.accounts.map((account) => mapAccount(position, account));
  if (!same(ids, c.output.accountIds)) {
    diffs.push(`mapAccount: ${JSON.stringify(ids)} != ${JSON.stringify(c.output.accountIds)}`);
  }
  return diffs;
}

/** The differences between the port and the captured case; empty when they match exactly. */
export function compareFposMappingCase(c: FposMappingCase): string[] {
  return isTaxCase(c) ? compareTaxCase(c) : compareAccountCase(c);
}

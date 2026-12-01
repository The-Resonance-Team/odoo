// Comparison of the fiscal position matching vectors (scripts/capture-fpos-matching.py) with the port.
// Exact: the expected fiscal position id (or null), and the stored zip values and validity of a range.
import {
  convertZipValues,
  getFiscalPosition,
  getFirstMatchingFpos,
  isValidZipRange,
  type FiscalCompanyInput,
  type FiscalPartnerInput,
  type FiscalPositionMatchInput,
} from '@odoo/pkg-tax/fiscal-position';

import type { FposHeader } from './fpos-mapping-compare';

type Id = string;
type Partner = FiscalPartnerInput & { countryId: Id | null };
type Fpos = FiscalPositionMatchInput & { id: Id };

export type GetCase = {
  name: string;
  input: {
    call: 'getFiscalPosition';
    company: FiscalCompanyInput;
    partner: Partner | null;
    delivery: Partner | null;
    fiscalPositions: Fpos[];
  };
  output: { fiscalPositionId: Id | null };
};

export type FirstCase = {
  name: string;
  input: { call: 'getFirstMatchingFpos'; partner: Partner; fiscalPositions: Fpos[] };
  output: { fiscalPositionId: Id | null };
};

/** A raw zip value passed to `create`: a string, Python `None` (null), or an int such as `0`. */
export type RawZip = string | number | null;

export type ZipCase = {
  name: string;
  input: { call: 'zipConfig'; zipFrom: RawZip; zipTo: RawZip };
  output: { valid: boolean; stored: { zipFrom: string | null; zipTo: string | null } | null };
};

export type FposMatchingCase = GetCase | FirstCase | ZipCase;
export type FposMatchingFile = FposHeader & { cases: FposMatchingCase[] };

export const isGet = (c: FposMatchingCase): c is GetCase => c.input.call === 'getFiscalPosition';
export const isFirst = (c: FposMatchingCase): c is FirstCase =>
  c.input.call === 'getFirstMatchingFpos';
export const isZip = (c: FposMatchingCase): c is ZipCase => c.input.call === 'zipConfig';

const truthy = (value: RawZip): boolean => value !== null && value !== '' && value !== 0;
// A Char field stores `str(value)` of an int and NULL for None.
const asChar = (value: RawZip): string | null => (value === null ? null : String(value));

/** What `create` stores: `_convert_zip_values` only when both raw values are truthy (account/models/partner.py:203-209). */
export function storedZips(zipFrom: RawZip, zipTo: RawZip): [string | null, string | null] {
  if (!truthy(zipFrom) || !truthy(zipTo)) return [asChar(zipFrom), asChar(zipTo)];
  return convertZipValues(String(zipFrom), String(zipTo));
}

function compareZipCase(c: ZipCase): string[] {
  const [zipFrom, zipTo] = storedZips(c.input.zipFrom, c.input.zipTo);
  const valid = isValidZipRange(zipFrom, zipTo);
  const diffs: string[] = [];
  if (valid !== c.output.valid) diffs.push(`isValidZipRange: ${valid} != ${c.output.valid}`);
  const stored = { zipFrom, zipTo };
  if (c.output.stored && JSON.stringify(stored) !== JSON.stringify(c.output.stored)) {
    diffs.push(`stored: ${JSON.stringify(stored)} != ${JSON.stringify(c.output.stored)}`);
  }
  return diffs;
}

/** The fiscal position the port selects for a `getFiscalPosition` or `getFirstMatchingFpos` case. */
export function portResult(c: GetCase | FirstCase): Id | null {
  const result = isGet(c)
    ? getFiscalPosition(c.input.fiscalPositions, c.input.partner, c.input.company, c.input.delivery)
    : getFirstMatchingFpos(c.input.fiscalPositions, c.input.partner);
  return result as Id | null;
}

/** The differences between the port and the captured case; empty when they match exactly. */
export function compareFposMatchingCase(c: FposMatchingCase): string[] {
  if (isZip(c)) return compareZipCase(c);
  const result = portResult(c);
  return result === c.output.fiscalPositionId
    ? []
    : [
        `fiscal position: ${JSON.stringify(result)} != ${JSON.stringify(c.output.fiscalPositionId)}`,
      ];
}

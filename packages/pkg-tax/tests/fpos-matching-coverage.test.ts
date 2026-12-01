// Coverage of fpos-matching.json: the pinned cases exist and each bucket of the generator has enough cases,
// including zips that order differently by code point (Python) and by UTF-16 code unit (naive JS).
import { describe, expect, test } from 'bun:test';

import { hasVat } from '@odoo/pkg-tax/fiscal-position';

import {
  isFirst,
  isGet,
  isZip,
  type FirstCase,
  type GetCase,
  type ZipCase,
} from './fpos-matching-compare';
import { loadFposMatching } from './vector-files';

const file = loadFposMatching('fpos-matching.json');
const gets = file.cases.filter(isGet);
const firsts = file.cases.filter(isFirst);
const zips = file.cases.filter(isZip);
const matching: (GetCase | FirstCase)[] = [...gets, ...firsts];
const count = <T>(cases: T[], predicate: (c: T) => boolean): number =>
  cases.filter(predicate).length;
const nonBmp = (s: string | null): boolean => s !== null && [...s].some((ch) => ch.length === 2);
const zipStrings = (c: GetCase | FirstCase): (string | null)[] => [
  c.input.partner?.zip ?? null,
  ...c.input.fiscalPositions.flatMap((f) => [f.zipFrom, f.zipTo]),
];
const visible = (c: GetCase) =>
  c.input.fiscalPositions.filter((f) => c.input.company.parentIds.includes(f.companyId));

const codePoints = (s: string): number[] => [...s].map((ch) => ch.codePointAt(0)!);
function compareCodePoints(a: string, b: string): number {
  const [x, y] = [codePoints(a), codePoints(b)];
  for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return x[i]! - y[i]!;
  return x.length - y.length;
}
/** True when JS `<=` on UTF-16 code units and Python's code point order disagree on a zip range of the case. */
const zipOrderDiffers = (c: GetCase | FirstCase): boolean => {
  const zip = c.input.partner?.zip;
  return c.input.fiscalPositions.some(({ zipFrom: from, zipTo: to }) => {
    if (!from || !to || !zip) return false;
    const python = compareCodePoints(from, zip) <= 0 && compareCodePoints(zip, to) <= 0;
    return python !== (from <= zip && zip <= to);
  });
};

describe('fpos-matching.json covers each bucket of the generator', () => {
  test('sizes', () => {
    expect(gets.length).toBeGreaterThanOrEqual(120);
    expect(firsts.length).toBeGreaterThanOrEqual(30);
    expect(zips.length).toBe(30);
  });

  test('the mandatory and ported cases are present', () => {
    const names = new Set(file.cases.map((c) => c.name));
    for (const name of [
      'M1-export',
      'M2-delivery-manual-wins',
      'M3-child-before-sequence',
      'M3-first-depth-tie-order',
      'T10-forced',
      'T30-case-6',
      'T367-first-sequence',
      'T399-parent-depth',
      'T441-vat-3',
    ]) {
      expect(names).toContain(`fpos-matching-${name}`);
    }
  });

  test('zips: non-BMP characters, letters, whitespace and code point versus UTF-16 order', () => {
    expect(count(matching, (c) => zipStrings(c).some(nonBmp))).toBeGreaterThanOrEqual(12);
    expect(count(matching, zipOrderDiffers)).toBeGreaterThanOrEqual(2);
    expect(
      count(matching, (c) => /[A-Za-z]/.test(c.input.partner?.zip ?? '')),
    ).toBeGreaterThanOrEqual(4);
    expect(count(matching, (c) => /\s/.test(c.input.partner?.zip ?? ''))).toBeGreaterThanOrEqual(4);
  });

  test('vat required, EU prefixes, states, groups and countries', () => {
    const vatRequired = (c: GetCase | FirstCase) =>
      c.input.fiscalPositions.some((f) => f.vatRequired);
    expect(
      count(matching, (c) => vatRequired(c) && !hasVat(c.input.partner?.vat)),
    ).toBeGreaterThanOrEqual(8);
    expect(
      count(matching, (c) => vatRequired(c) && hasVat(c.input.partner?.vat)),
    ).toBeGreaterThanOrEqual(8);
    expect(
      count(
        gets,
        (c) =>
          c.input.delivery !== null && hasVat(c.input.company.vat) && hasVat(c.input.partner?.vat),
      ),
    ).toBeGreaterThanOrEqual(8);
    expect(
      count(gets, (c) => c.input.fiscalPositions.some((f) => f.stateIds.length > 0)),
    ).toBeGreaterThanOrEqual(8);
    expect(
      count(gets, (c) => c.input.fiscalPositions.some((f) => f.countryGroupId !== null)),
    ).toBeGreaterThanOrEqual(8);
    expect(
      count(gets, (c) =>
        c.input.fiscalPositions.some((f) => f.countryGroupExcludeStateIds.length > 0),
      ),
    ).toBeGreaterThanOrEqual(4);
    expect(
      count(gets, (c) => c.input.partner !== null && c.input.partner.countryId === null),
    ).toBeGreaterThanOrEqual(8);
    expect(count(gets, (c) => c.input.partner === null)).toBeGreaterThanOrEqual(8);
  });

  test('auto-apply, companies, manual positions and sort ties', () => {
    expect(
      count(gets, (c) => c.input.fiscalPositions.some((f) => !f.autoApply)),
    ).toBeGreaterThanOrEqual(8);
    expect(
      count(gets, (c) => visible(c).length < c.input.fiscalPositions.length),
    ).toBeGreaterThanOrEqual(8);
    const manual = (c: GetCase) =>
      c.input.partner?.manualFiscalPositionId != null ||
      c.input.delivery?.manualFiscalPositionId != null;
    expect(count(gets, manual)).toBeGreaterThanOrEqual(8);
    const depths = (c: GetCase | FirstCase) =>
      new Set(c.input.fiscalPositions.map((f) => f.companyParentIds.length));
    expect(count(matching, (c) => depths(c).size > 1)).toBeGreaterThanOrEqual(8);
    const tie = (c: FirstCase) =>
      c.input.fiscalPositions.some((f, i, all) =>
        all.some(
          (g, j) =>
            j !== i &&
            g.sequence === f.sequence &&
            g.companyParentIds.length === f.companyParentIds.length,
        ),
      );
    expect(count(firsts, tie)).toBeGreaterThanOrEqual(8);
  });

  test('zip configurations: digit classes, int 0, empty and one-sided ranges', () => {
    const raw = (c: ZipCase) => [c.input.zipFrom, c.input.zipTo];
    for (const value of ['٣', '１２', '²', '①', '𝟏', '½', 'Ⅳ', '', 0, null]) {
      expect(zips.some((c) => raw(c).includes(value))).toBe(true);
    }
    expect(count(zips, (c) => !c.output.valid)).toBeGreaterThanOrEqual(8);
    expect(
      count(zips, (c) => raw(c).some((v) => typeof v === 'string' && nonBmp(v))),
    ).toBeGreaterThanOrEqual(4);
  });
});

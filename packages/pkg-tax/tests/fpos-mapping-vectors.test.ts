// Differential test: fiscal position tax and account mapping against vectors captured from a real
// Odoo 20 (scripts/capture-fpos-mapping.py). CI only compares; it never starts Odoo.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  compareFposMappingCase,
  FPOS_VERSION,
  isTaxCase,
  type AccountMapCase,
  type TaxMapCase,
} from './fpos-mapping-compare';
import { fposFiles, loadFposMapping, vectorsDir } from './vector-files';

const ORACLE_COMMIT = '67611077d3eee3553491e6e6a8afe5d538dbeb7b';
const file = loadFposMapping('fpos-mapping.json');
const taxCases = file.cases.filter(isTaxCase);
const accountCases = file.cases.filter((c): c is AccountMapCase => !isTaxCase(c));
const count = <T>(cases: T[], predicate: (c: T) => boolean): number =>
  cases.filter(predicate).length;

const keys = (c: TaxMapCase): string[] => Object.keys(c.input.fiscalPosition?.taxMap ?? {});
const queried = (c: TaxMapCase) =>
  c.input.taxes.map((t) => ({ ...t, mapped: keys(c).includes(t.id) }));
const unmapped = (c: TaxMapCase) => queried(c).filter((t) => c.input.fiscalPosition && !t.mapped);

describe('fpos-mapping.json', () => {
  test('is in the shared list of fiscal position files', () => {
    expect(fposFiles).toContain('fpos-mapping.json');
  });

  test('header records the oracle and the generator', () => {
    expect(file.version).toBe(FPOS_VERSION);
    expect(file.kind).toBe('fpos-mapping');
    expect(file.scope).toBe('fpos-mapping');
    expect(file.oracle.odoo).toBe('20');
    expect(file.oracle.commit).toBe(ORACLE_COMMIT);
    expect(file.oracle.modules).toEqual(['account']);
    expect(file.oracle.demoData).toBe(false);
    expect(file.oracle.dockerImageId).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(file.oracle.imageInputsSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(file.generator.name).toBe('fpos-mapping-random-v1');
    expect(file.generator.seed).toBe(20260180);
    expect(file.cases.length).toBe(file.generator.cases);
    expect(file.cases.length).toBe(200);
  });

  test('contains no secrets, hashes or dumps', () => {
    const text = readFileSync(join(vectorsDir, 'fpos-mapping.json'), 'utf8');
    expect(text).not.toMatch(
      /password|passwd|secret|token|api[_-]?key|\$pbkdf2|\$2[aby]\$|pg_dump|INSERT INTO/i,
    );
  });

  test('all case names are unique', () => {
    expect(new Set(file.cases.map((c) => c.name)).size).toBe(file.cases.length);
  });

  for (const vectorCase of file.cases) {
    test(vectorCase.name, () => {
      expect(compareFposMappingCase(vectorCase).join('\n')).toBe('');
    });
  }
});

describe('fpos-mapping.json covers each bucket of the generator', () => {
  test('sizes', () => {
    expect(taxCases.length).toBe(120);
    expect(accountCases.length).toBe(80);
  });

  test('tax cases: positions, unmapped taxes and map entries', () => {
    expect(count(taxCases, (c) => c.input.fiscalPosition === null)).toBeGreaterThanOrEqual(8);
    expect(count(taxCases, (c) => c.input.taxes.length === 0)).toBeGreaterThanOrEqual(8);
    const own = (c: TaxMapCase, id: string) => c.input.fiscalPosition?.id === id;
    expect(
      count(taxCases, (c) => unmapped(c).some((t) => t.fiscalPositionIds.length === 0)),
    ).toBeGreaterThanOrEqual(8);
    expect(
      count(taxCases, (c) => unmapped(c).some((t) => t.fiscalPositionIds.some((f) => own(c, f)))),
    ).toBeGreaterThanOrEqual(8);
    expect(
      count(taxCases, (c) =>
        unmapped(c).some(
          (t) => t.fiscalPositionIds.length > 0 && !t.fiscalPositionIds.some((f) => own(c, f)),
        ),
      ),
    ).toBeGreaterThanOrEqual(8);
    expect(
      count(taxCases, (c) =>
        Object.values(c.input.fiscalPosition?.taxMap ?? {}).some((d) => d.length === 1),
      ),
    ).toBeGreaterThanOrEqual(8);
    expect(
      count(taxCases, (c) =>
        Object.values(c.input.fiscalPosition?.taxMap ?? {}).some((d) => d.length > 1),
      ),
    ).toBeGreaterThanOrEqual(8);
  });

  test('tax cases: shared destinations, duplicates and chains', () => {
    const shared = (c: TaxMapCase) => {
      const destinations = Object.values(c.input.fiscalPosition?.taxMap ?? {}).flat();
      return destinations.length !== new Set(destinations).size;
    };
    expect(count(taxCases, shared)).toBeGreaterThanOrEqual(8);
    expect(
      count(taxCases, (c) => new Set(c.input.taxes.map((t) => t.id)).size < c.input.taxes.length),
    ).toBeGreaterThanOrEqual(8);
    expect(
      count(taxCases, (c) =>
        queried(c).some(
          (t) =>
            t.mapped &&
            t.fiscalPositionIds.length > 0 &&
            !t.fiscalPositionIds.includes(c.input.fiscalPosition!.id),
        ),
      ),
    ).toBeGreaterThanOrEqual(8);
    expect(
      count(taxCases, (c) => {
        const destinations = Object.values(c.input.fiscalPosition?.taxMap ?? {}).flat();
        return queried(c).some((t) => t.mapped && destinations.includes(t.id));
      }),
    ).toBeGreaterThanOrEqual(8);
  });

  test('account cases: repeated sources, identity lines, chains, empty position and empty account', () => {
    const lines = (c: AccountMapCase) => c.input.lines;
    expect(
      count(accountCases, (c) => new Set(lines(c).map((l) => l.srcId)).size < lines(c).length),
    ).toBeGreaterThanOrEqual(8);
    expect(
      count(accountCases, (c) => lines(c).some((l) => l.srcId === l.destId)),
    ).toBeGreaterThanOrEqual(8);
    expect(
      count(accountCases, (c) =>
        lines(c).some((l) => lines(c).some((m) => m.srcId === l.destId && m !== l)),
      ),
    ).toBeGreaterThanOrEqual(8);
    expect(count(accountCases, (c) => c.input.fiscalPosition === null)).toBeGreaterThanOrEqual(8);
    expect(count(accountCases, (c) => c.input.accounts.includes(null))).toBeGreaterThanOrEqual(8);
    expect(
      count(accountCases, (c) =>
        c.input.accounts.some((a) => a !== null && !lines(c).some((l) => l.srcId === a)),
      ),
    ).toBeGreaterThanOrEqual(8);
  });
});

describe('the mapping comparator detects changes', () => {
  const taxSample = taxCases.find((c) => c.input.fiscalPosition && c.output.taxIds.length > 1)!;
  const accountSample = accountCases.find(
    (c) => c.input.fiscalPosition && c.input.lines.length > 1,
  )!;

  test('a changed or reordered tax id is a diff', () => {
    const changed = structuredClone(taxSample);
    changed.output.taxIds.reverse();
    expect(compareFposMappingCase(changed)).toHaveLength(1);
  });

  test('a changed computed map is a diff', () => {
    const changed = structuredClone(taxSample);
    changed.output.computedTaxMap = { tax_changed: ['tax_changed'] };
    expect(compareFposMappingCase(changed)).toHaveLength(1);
  });

  test('a changed mapped account or computed account map is a diff', () => {
    const changed = structuredClone(accountSample);
    changed.output.accountIds[0] = 'acc_changed';
    changed.output.computedAccountMap = {};
    expect(compareFposMappingCase(changed)).toHaveLength(2);
  });
});

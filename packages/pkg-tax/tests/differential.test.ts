// Differential test: pkg-tax against vectors captured from a real Odoo 20 (scripts/capture.sh).
// CI only runs this comparison; it never starts Odoo.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { compareCase, runCase, SUPPORTED_VERSIONS } from './vector-compare';
import { bitsOf, files, load, nextAwayFromZero, vectorsDir } from './vector-files';

const ORACLE_COMMIT = '67611077d3eee3553491e6e6a8afe5d538dbeb7b';

describe('vector files', () => {
  test('at least the tracer file exists', () => {
    expect(files).toContain('tracer.json');
  });

  for (const name of files) {
    const file = load(name);

    describe(name, () => {
      test('header records the oracle and the generator', () => {
        expect(SUPPORTED_VERSIONS).toContain(file.version);
        expect(file.oracle.odoo).toBe('20');
        expect(file.oracle.commit).toBe(ORACLE_COMMIT);
        expect(file.oracle.modules).toEqual(['account']);
        expect(file.oracle.demoData).toBe(false);
        expect(file.oracle.dockerImageId).toMatch(/^sha256:[0-9a-f]{64}$/);
        expect(file.oracle.imageInputsSha256).toMatch(/^[0-9a-f]{64}$/);
        expect(file.oracle.pythonBaseImageDigest).toMatch(/^sha256:[0-9a-f]{64}$/);
        expect(file.oracle.postgresImage).toMatch(/^sha256:[0-9a-f]{64}$/);
        expect(Number.isInteger(file.generator.seed)).toBe(true);
        expect(file.cases.length).toBe(file.generator.cases);
      });

      test('contains no secrets, hashes or dumps', () => {
        const text = readFileSync(join(vectorsDir, name), 'utf8');
        expect(text).not.toMatch(
          /password|passwd|secret|token|api[_-]?key|\$pbkdf2|\$2[aby]\$|pg_dump|INSERT INTO/i,
        );
      });

      test('all case names are unique', () => {
        expect(new Set(file.cases.map((c) => c.name)).size).toBe(file.cases.length);
      });

      for (const vectorCase of file.cases) {
        test(vectorCase.name, () => {
          const diffs = compareCase(vectorCase, runCase(vectorCase));
          // Join the diffs so a failure prints every differing number.
          expect(diffs.join('\n')).toBe('');
        });
      }
    });
  }
});

describe('the comparator detects a changed rounding', () => {
  const tracer = load('tracer.json');
  const sample = tracer.cases.filter((c) => c.input.taxes.length > 0).slice(0, 20);

  test('the unchanged rounding matches on the sample', () => {
    for (const vectorCase of sample) {
      expect(compareCase(vectorCase, runCase(vectorCase))).toEqual([]);
    }
  });

  test('rounding to 0.05 instead of 0.01 produces readable diffs', () => {
    const allDiffs = sample.flatMap((c) => compareCase(c, runCase(c, { precisionRounding: 0.05 })));
    expect(allDiffs.length).toBeGreaterThan(0);
    expect(allDiffs[0]).toMatch(/^tracer-\d{3} \S+: expected -?[\d.e-]+, got -?[\d.e-]+$/);
  });

  test('-0 is not equal to 0', () => {
    const vectorCase = structuredClone(tracer.cases.find((c) => c.input.taxes.length === 0)!);
    const result = runCase(vectorCase);
    vectorCase.output.totalExcluded = Object.is(result.totalExcluded, 0) ? -0 : 0;
    expect(Object.is(vectorCase.output.totalExcluded, result.totalExcluded)).toBe(false);
    const diffs = compareCase(vectorCase, result);
    expect(diffs.some((d) => d.includes('totalExcluded'))).toBe(true);
  });

  test('a one-bit change in an expected number is a diff, also for totals of 4096 or more', () => {
    const cases = tracer.cases.filter((c) => Number.isFinite(c.output.totalIncluded));
    expect(cases.some((c) => Math.abs(c.output.totalIncluded) >= 4096)).toBe(true);
    for (const original of cases) {
      const vectorCase = structuredClone(original);
      vectorCase.output.totalIncluded = nextAwayFromZero(original.output.totalIncluded);
      expect(Object.is(vectorCase.output.totalIncluded, original.output.totalIncluded)).toBe(false);
      expect(bitsOf(vectorCase.output.totalIncluded) - bitsOf(original.output.totalIncluded)).toBe(
        1n,
      );
      const diffs = compareCase(vectorCase, runCase(vectorCase));
      expect(diffs.filter((d) => d.includes('totalIncluded')).length).toBe(1);
    }
  });

  test('priceInclude is compared in both directions', () => {
    const original = sample.find((c) => c.output.taxes.length > 0)!;
    const result = runCase(original);
    expect(compareCase(original, result)).toEqual([]);

    const expectedTrue = structuredClone(original);
    expectedTrue.output.taxes[0]!.priceInclude = true;
    expect(compareCase(expectedTrue, result).some((d) => d.includes('priceInclude'))).toBe(true);

    const gotTrue = {
      ...result,
      taxesData: result.taxesData.map((d, i) => (i === 0 ? { ...d, priceInclude: true } : d)),
    };
    expect(compareCase(original, gotTrue).some((d) => d.includes('priceInclude'))).toBe(true);
  });

  test('a one-bit change in a base and in a tax amount is a diff', () => {
    const priceIncluded = load('price-included.json');
    const original = priceIncluded.cases.find(
      (c) => c.output.taxes.length > 0 && Number.isFinite(c.output.taxes[0]!.base),
    )!;
    const baseChanged = structuredClone(original);
    baseChanged.output.taxes[0]!.base = nextAwayFromZero(original.output.taxes[0]!.base);
    expect(
      compareCase(baseChanged, runCase(baseChanged)).filter((d) => d.includes('base')),
    ).toHaveLength(1);
    const amountChanged = structuredClone(original);
    amountChanged.output.taxes[0]!.amount = nextAwayFromZero(original.output.taxes[0]!.amount);
    expect(
      compareCase(amountChanged, runCase(amountChanged)).filter((d) => d.includes('amount')),
    ).toHaveLength(1);
  });
});

describe('the comparator detects group and order changes', () => {
  const groups = load('groups.json');
  const grouped = groups.cases.find(
    (c) => c.output.taxes.length >= 2 && c.output.taxes.some((t) => t.group === 0),
  )!;

  test('a wrong group is reported in both directions', () => {
    const result = runCase(grouped);
    expect(compareCase(grouped, result)).toEqual([]);
    const i = grouped.output.taxes.findIndex((t) => t.group === 0);
    const expectedGroup = structuredClone(grouped);
    expectedGroup.output.taxes[i]!.group = 99;
    expect(compareCase(expectedGroup, result).some((d) => d.includes('group'))).toBe(true);
    const gotGroup = {
      ...result,
      taxesData: result.taxesData.map((d, j) => (j === i ? { ...d, groupTaxId: 99 } : d)),
    };
    expect(compareCase(grouped, gotGroup).some((d) => d.includes('group'))).toBe(true);
  });

  test('a swapped pair of expected taxes is reported', () => {
    const swapped = structuredClone(grouped);
    const [a, b] = swapped.output.taxes;
    swapped.output.taxes[0] = b!;
    swapped.output.taxes[1] = a!;
    expect(compareCase(swapped, runCase(swapped)).some((d) => d.includes('taxes[0].id'))).toBe(
      true,
    );
  });

  test('a one-bit change in a base of base-propagation.json is reported', () => {
    const original = load('base-propagation.json').cases.find(
      (c) => c.output.taxes.length >= 2 && c.output.taxes[1]!.base !== 0,
    )!;
    const changed = structuredClone(original);
    changed.output.taxes[1]!.base = nextAwayFromZero(original.output.taxes[1]!.base);
    expect(compareCase(changed, runCase(changed)).filter((d) => d.includes('base'))).toHaveLength(
      1,
    );
  });
});

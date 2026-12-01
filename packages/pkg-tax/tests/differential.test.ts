// Differential test: pkg-tax against vectors captured from a real Odoo 20 (scripts/capture.sh).
// CI only runs this comparison; it never starts Odoo.
import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { compareCase, runCase, SUPPORTED_VERSION, type VectorFile } from './vector-compare';

const vectorsDir = join(import.meta.dir, 'vectors');
const files = readdirSync(vectorsDir)
  .filter((name) => name.endsWith('.json'))
  .sort();

const f64 = new Float64Array(1);
const i64 = new BigInt64Array(f64.buffer);

/** The raw bit pattern of a double as a signed 64-bit integer. */
function bitsOf(value: number): bigint {
  f64[0] = value;
  return i64[0]!;
}

/** The next representable double in magnitude: always exactly one ulp from `value` (finite, not the largest). */
function nextAwayFromZero(value: number): number {
  i64[0] = bitsOf(value) + 1n;
  return f64[0]!;
}

const ORACLE_COMMIT = '67611077d3eee3553491e6e6a8afe5d538dbeb7b';

function load(name: string): VectorFile {
  return JSON.parse(readFileSync(join(vectorsDir, name), 'utf8')) as VectorFile;
}

describe('vector files', () => {
  test('at least the tracer file exists', () => {
    expect(files).toContain('tracer.json');
  });

  for (const name of files) {
    const file = load(name);

    describe(name, () => {
      test('header records the oracle and the generator', () => {
        expect(file.version).toBe(SUPPORTED_VERSION);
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

    const gotTrue = structuredClone(original);
    (gotTrue.input.taxes[0]! as { priceInclude: boolean }).priceInclude = true;
    expect(compareCase(gotTrue, result).some((d) => d.includes('priceInclude'))).toBe(true);
  });
});

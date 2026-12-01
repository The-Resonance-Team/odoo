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

  test('a one-bit change in an expected number is a diff', () => {
    const vectorCase = structuredClone(sample[0]!);
    vectorCase.output.totalIncluded =
      vectorCase.output.totalIncluded + Number.EPSILON * 0 + 2 ** -40;
    expect(compareCase(vectorCase, runCase(vectorCase)).length).toBeGreaterThan(0);
  });
});

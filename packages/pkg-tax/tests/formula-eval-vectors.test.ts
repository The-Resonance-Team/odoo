// Differential test: `computeAll` with `code` taxes against vectors captured from a real Odoo 20 with
// `account_tax_python` (scripts/capture-formula-eval.py). CI only compares; it never starts Odoo.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  compareEvalCase,
  decode,
  runEvalCase,
  type EvalVectorCase,
  type FormulaEvalFile,
} from './formula-eval-compare';
import { formulaFiles, vectorsDir } from './vector-files';

const ORACLE_COMMIT = '67611077d3eee3553491e6e6a8afe5d538dbeb7b';
const text = readFileSync(join(vectorsDir, 'formula-eval.json'), 'utf8');
const file = JSON.parse(text) as FormulaEvalFile;

function keysAreSorted(value: unknown): boolean {
  if (Array.isArray(value)) return value.every(keysAreSorted);
  if (value === null || typeof value !== 'object') return true;
  const keys = Object.keys(value);
  return (
    keys.join('\0') === [...keys].sort().join('\0') && Object.values(value).every(keysAreSorted)
  );
}

describe('formula-eval.json', () => {
  test('is in the list of formula files', () => {
    expect(formulaFiles).toContain('formula-eval.json');
  });

  test('header records the oracle and the generator', () => {
    expect(file.version).toBe(8);
    expect(file.kind).toBe('formula-eval');
    expect(file.scope).toBe('formula-eval');
    expect(file.oracle.odoo).toBe('20');
    expect(file.oracle.commit).toBe(ORACLE_COMMIT);
    expect(file.oracle.modules).toEqual(['account', 'account_tax_python']);
    expect(file.oracle.demoData).toBe(false);
    expect(file.oracle.dockerImageId).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(file.oracle.imageInputsSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(file.generator.name).toBe('formula-eval-random-v1');
    expect(file.generator.seed).toBe(20260183);
    expect(file.cases.length).toBe(file.generator.cases);
    expect(file.cases.length).toBeGreaterThanOrEqual(200);
  });

  test('contains no secrets, hashes or dumps', () => {
    expect(text).not.toMatch(
      /password|passwd|secret|token|api[_-]?key|\$pbkdf2|\$2[aby]\$|pg_dump|INSERT INTO/i,
    );
  });

  test('keys are sorted and case ids are unique', () => {
    expect(keysAreSorted(file)).toBe(true);
    expect(new Set(file.cases.map((c) => c.id)).size).toBe(file.cases.length);
  });

  test('the cases use symbolic ids', () => {
    for (const c of file.cases) {
      c.input.taxes.forEach((tax, i) =>
        expect(tax.id).toBeLessThanOrEqual(c.input.taxes.length + i),
      );
      for (const tax of c.input.taxes) expect(tax.id).toBeLessThanOrEqual(c.input.taxes.length);
    }
  });

  test('covers the results of a formula: skip, int, float, errors, reverse charge, both rounding methods', () => {
    const results = file.cases.flatMap((c) => (c.output.ok ? [c] : []));
    const codes = new Set(file.cases.flatMap((c) => (c.output.ok ? [] : [c.output.error.code])));
    for (const code of [
      'type_error',
      'overflow_error',
      'key_error',
      'unsupported_field_type',
      'value_error',
    ]) {
      expect(codes.has(code)).toBe(true);
    }
    expect(results.some((c) => c.output.ok && c.output.taxes.length === 0)).toBe(true);
    expect(results.some((c) => c.output.ok && c.output.taxes.some((t) => t.isReverseCharge))).toBe(
      true,
    );
    expect(
      results.some(
        (c) =>
          c.output.ok &&
          c.output.taxes.some((t) => t.isReverseCharge && Object.is(decode(t.amount), 0)),
      ),
    ).toBe(true);
    for (const method of ['round_per_line', 'round_globally']) {
      expect(file.cases.some((c) => c.input.roundingMethod === method)).toBe(true);
    }
    expect(
      file.cases.some((c) => c.input.taxes.some((t) => t.priceIncludeOverride === 'tax_included')),
    ).toBe(true);
    expect(file.cases.some((c) => c.input.taxes.some((t) => t.amountType !== 'code'))).toBe(true);
    expect(file.cases.some((c) => c.input.specialMode !== false)).toBe(true);
  });

  const check = (c: EvalVectorCase, withDecodedInfo: boolean): void => {
    expect(compareEvalCase(c, runEvalCase(c, withDecodedInfo)).join('\n')).toBe('');
  };
  for (const vectorCase of file.cases) {
    test(`${vectorCase.id} (decoded info of the vector)`, () => check(vectorCase, true));
    test(`${vectorCase.id} (decoded info computed from the formula)`, () =>
      check(vectorCase, false));
  }
});

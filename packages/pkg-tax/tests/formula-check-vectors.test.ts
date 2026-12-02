// Differential test: the save-time formula check against vectors captured from a real Odoo 20 with
// `account_tax_python` (scripts/capture-formula-check.py). CI only compares; it never starts Odoo.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { checkFormula } from '../formula';
import { compareFormulaCase, predicateOf, type FormulaCheckFile } from './formula-compare';
import { lexicalCorpus } from './formula-lexical-corpus';
import { formulaFiles, vectorsDir } from './vector-files';

const ORACLE_COMMIT = '67611077d3eee3553491e6e6a8afe5d538dbeb7b';
const text = readFileSync(join(vectorsDir, 'formula-check.json'), 'utf8');
const file = JSON.parse(text) as FormulaCheckFile;

describe('formula-check.json', () => {
  test('is in the list of formula files', () => {
    expect(formulaFiles).toContain('formula-check.json');
  });

  test('header records the oracle and the generator', () => {
    expect(file.version).toBe(7);
    expect(file.kind).toBe('formula-check');
    expect(file.scope).toBe('formula-check');
    expect(file.oracle.odoo).toBe('20');
    expect(file.oracle.commit).toBe(ORACLE_COMMIT);
    expect(file.oracle.modules).toEqual(['account', 'account_tax_python']);
    expect(file.oracle.demoData).toBe(false);
    expect(file.oracle.dockerImageId).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(file.oracle.imageInputsSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(file.generator.name).toBe('formula-check-random-v1');
    expect(file.generator.seed).toBe(20260182);
    expect(file.cases.length).toBe(file.generator.cases);
    expect(file.cases.length).toBeGreaterThanOrEqual(200);
  });

  test('contains no secrets, hashes or dumps', () => {
    expect(text).not.toMatch(
      /password|passwd|secret|token|api[_-]?key|\$pbkdf2|\$2[aby]\$|pg_dump|INSERT INTO/i,
    );
  });

  test('case ids are unique', () => {
    expect(new Set(file.cases.map((c) => c.id)).size).toBe(file.cases.length);
  });

  test('the TypeScript corpus generator reproduces the corpus formulas of the capture', () => {
    const captured = file.cases.filter((c) => c.source === 'corpus').map((c) => c.formula);
    expect(captured.length).toBe(file.generator.rng.corpusCases);
    expect(lexicalCorpus(file.generator.seed, file.generator.rng.corpusCases)).toEqual(captured);
  });

  test('keys are sorted and field lists are sorted', () => {
    for (const c of file.cases) {
      if (c.check.ok) {
        expect(c.check.productFields).toEqual([...c.check.productFields].sort());
        expect(c.check.productUomFields).toEqual([...c.check.productUomFields].sort());
      }
    }
  });

  test('covers every error code the check can report', () => {
    const codes = new Set(file.cases.flatMap((c) => (c.check.ok ? [] : [c.check.error.code])));
    const astCodes = new Set(
      file.cases.flatMap((c) => (c.checkAst.ok ? [] : [c.checkAst.error.code])),
    );
    for (const code of [
      'invalid_formula',
      'invalid_node',
      'constant_type',
      'unknown_identifier',
      'unknown_function',
      'kwargs_not_allowed',
      'subscript_form',
    ]) {
      expect(astCodes.has(code)).toBe(true);
    }
    expect(codes.has('field_not_accessible')).toBe(true);
    expect(file.cases.some((c) => c.check.ok)).toBe(true);
    expect(file.cases.filter((c) => c.check.ok && c.check.info).length).toBeGreaterThan(30);
  });

  test('a normalized formula normalizes to itself (Odoo re-checks the stored text)', () => {
    const predicate = predicateOf(file.fieldTable);
    for (const c of file.cases) {
      if (!c.check.ok) continue;
      const again = checkFormula(c.check.normalized, { fieldPredicate: predicate });
      expect(again.ok && again.normalized).toBe(c.check.normalized);
    }
  });

  for (const vectorCase of file.cases) {
    test(vectorCase.id, () => {
      expect(compareFormulaCase(vectorCase, file.fieldTable).join('\n')).toBe('');
    });
  }
});

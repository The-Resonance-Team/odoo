// Ported from addons/account_tax_python/tests/test_taxes_computation.py (Odoo 20): the check side of
// `test_formula`, and `test_invalid_formula`, `test_ast_transformer_normalizes`, `test_ast_validator`.
// The computations of `test_formula` arrive with the evaluator; `_run_js_tests` is not ported (docs/DIFF.md).
import { describe, expect, test } from 'bun:test';

import { checkFormula, checkFormulaAst, normalizeFormula, type FormulaError } from '../formula';
import { AST_REJECTED, FORMULAS, INVALID, NORMALIZED, type Expected } from './formula-ported.data';
import { fixturePredicate } from './formula-fixture';

function matches(error: FormulaError, expected: Expected): void {
  expect(String(error.code)).toBe(expected.code);
  for (const key of ['node', 'name', 'field'] as const) {
    if (expected[key] !== undefined) expect(error.params[key]).toBe(expected[key]);
  }
}

describe('test_formula (check side)', () => {
  for (const [formula, normalized] of FORMULAS) {
    test(formula, () => {
      const result = checkFormula(formula, { fieldPredicate: fixturePredicate });
      expect(result.ok && result.normalized).toBe(normalized);
    });
  }
});

describe('test_invalid_formula', () => {
  for (const [formula, expected] of INVALID) {
    test(formula, () => {
      const result = checkFormula(formula, { fieldPredicate: fixturePredicate });
      expect(result.ok).toBe(false);
      if (!result.ok) matches(result.error, expected);
    });
  }
});

describe('test_ast_transformer_normalizes', () => {
  for (const [formula, normalized, fields] of NORMALIZED) {
    test(formula, () => {
      const result = normalizeFormula(formula);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.normalized).toBe(normalized);
      expect(result.accessedFields['product.product']).toEqual(fields);
      expect(result.accessedFields['uom.uom']).toEqual([]);
    });
  }
});

describe('test_ast_validator', () => {
  for (const [formula, expected] of AST_REJECTED) {
    test(formula, () => {
      const result = checkFormulaAst(formula);
      expect(result.ok).toBe(false);
      if (!result.ok) matches(result.error, expected);
    });
  }
});

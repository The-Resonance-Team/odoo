/**
 * Tax formulas (ADR 0013, Odoo `account_tax_python`): the Odoo 20 safe subset of Python expressions.
 * A separate entry file so that `index.ts` stays the tax computation (packages/README.md).
 *
 * `parseFormula` accepts and rejects exactly what CPython 3.12's `ast.parse(text, mode="eval")` does for
 * the formulas Odoo can store, and returns the AST. `checkFormula` is the save-time check of
 * `account_tax_python` (strip, normalize with `ast.unparse` rules, validate); `normalizeFormula`,
 * `checkFormulaAst` and `formulaDecodedInfo` are its parts. `evaluateFormula` is `_eval_tax_amount_formula` on a Python value model
 * (BigInt int, float, bool, None) under the limits of `lib/formula/limits.ts`.
 */

import type { Expression } from './lib/formula/ast';
import { FormulaFailure, type FormulaError } from './lib/formula/errors';
import { parseEvalSource } from './lib/formula/parser';

export type { FormulaError, FormulaErrorCode, FormulaErrorParams } from './lib/formula/errors';
export { FormulaEvaluationError } from './lib/formula/errors';
export {
  checkFormula,
  checkFormulaAst,
  formulaDecodedInfo,
  normalizeFormula,
} from './lib/formula/check';
export type {
  AccessedFields,
  CheckAstResult,
  CheckOptions,
  CheckResult,
  DecodedInfoResult,
  FormulaDecodedInfo,
  FormulaFieldPredicate,
  FormulaModel,
  NormalizeResult,
} from './lib/formula/check';
export type * from './lib/formula/ast';
export { evaluateFormula } from './lib/formula/evaluate';
export type { EvaluateOptions, EvaluateResult } from './lib/formula/evaluate';
export type { FormulaContext, FormulaFieldMap, FormulaFieldValue } from './lib/formula/context';
export type { PyValue } from './lib/formula/py-value';
export {
  MAX_AST_NODES,
  MAX_EVAL_MILLISECONDS,
  MAX_FORMULA_LENGTH,
  MAX_NESTING_DEPTH,
} from './lib/formula/limits';

export type ParseResult = { ok: true; ast: Expression } | { ok: false; error: FormulaError };

/**
 * `ast.parse(text, mode="eval")`: the text is parsed as is (no strip, as in Odoo's `check_formula`).
 * Never throws for bad input: a SyntaxError or ValueError of Python is `invalid_formula`, and a
 * `\N{NAME}` string escape, which pkg-tax cannot resolve, is `unsupported_escape`. This parse has no
 * recursion bound (the limits of `checkFormula` come first elsewhere): an input nested so deeply that the
 * JavaScript stack overflows is `invalid_formula` too (CPython raises `RecursionError` or `MemoryError`).
 */
export function parseFormula(text: string): ParseResult {
  try {
    return { ok: true, ast: parseEvalSource(text) };
  } catch (error) {
    if (error instanceof FormulaFailure) return { ok: false, error: error.error };
    if (error instanceof RangeError && /call stack/i.test(error.message)) {
      return {
        ok: false,
        error: { code: 'invalid_formula', params: { reason: 'too deeply nested' } },
      };
    }
    throw error;
  }
}

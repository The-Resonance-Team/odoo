/**
 * Tax formulas (ADR 0013, Odoo `account_tax_python`): the Odoo 20 safe subset of Python expressions.
 * A separate entry file so that `index.ts` stays the tax computation (packages/README.md).
 *
 * This slice has the lexer and parser: `parseFormula` accepts and rejects exactly what CPython 3.12's
 * `ast.parse(text, mode="eval")` does for the formulas Odoo can store, and returns the AST. The
 * validator, normalisation and evaluation arrive in the following slices.
 */

import type { Expression } from './lib/formula/ast';
import { FormulaFailure, type FormulaError } from './lib/formula/errors';
import { parseEvalSource } from './lib/formula/parser';

export type { FormulaError, FormulaErrorCode, FormulaErrorParams } from './lib/formula/errors';
export { FormulaEvaluationError } from './lib/formula/errors';
export { pyBytesRepr, pyFloatRepr, pyImagRepr, pyStrRepr } from './lib/formula/py-repr';
export { NODE_FIELDS } from './lib/formula/ast';
export type * from './lib/formula/ast';

export type ParseResult = { ok: true; ast: Expression } | { ok: false; error: FormulaError };

/**
 * `ast.parse(text, mode="eval")`: the text is parsed as is (no strip, as in Odoo's `check_formula`).
 * Never throws for bad input: a SyntaxError or ValueError of Python is `invalid_formula`, and a
 * `\N{NAME}` string escape, which pkg-tax cannot resolve, is `unsupported_escape`.
 */
export function parseFormula(text: string): ParseResult {
  try {
    return { ok: true, ast: parseEvalSource(text) };
  } catch (error) {
    if (error instanceof FormulaFailure) return { ok: false, error: error.error };
    throw error;
  }
}

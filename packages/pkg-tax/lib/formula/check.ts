// `check_formula`, `normalize_formula` and `_check_and_normalize_formula` of `account_tax_python`
// (`tools/formula_utils.py:121-163`, `models/account_tax.py:51-93`). Never throws for bad input.
import type { Expression } from './ast';
import { FormulaFailure, type FormulaError } from './errors';
import { parseEvalSource } from './parser';
import { FORMULA_MODELS, ProductUomFieldRewriter, type FormulaModel } from './rewriter';
import { unparse } from './unparse';
import { validateTree } from './validator';

/** Odoo's `is_field_serializable(model, field)`: the caller knows the schema, pkg-tax does not. */
export type FormulaFieldPredicate = (model: FormulaModel, field: string) => boolean;
export type { FormulaModel };

export interface AccessedFields {
  'product.product': string[];
  'uom.uom': string[];
}

/** `formula_decoded_info` of `account.tax`: `js_formula` equals `py_formula` (`account_tax.py:62-63`). */
export interface FormulaDecodedInfo {
  jsFormula: string;
  pyFormula: string;
  productFields: string[];
  productUomFields: string[];
}

export type ParsedOrError = { ok: true; tree: Expression } | { ok: false; error: FormulaError };

function parse(text: string): ParsedOrError {
  try {
    return { ok: true, tree: parseEvalSource(text) };
  } catch (error) {
    if (error instanceof FormulaFailure) return { ok: false, error: error.error };
    throw error;
  }
}

/** Python's `sorted()` on str compares code points; JavaScript's default compares UTF-16 units. */
function compareCodePoints(a: string, b: string): number {
  const left = Array.from(a, (ch) => ch.codePointAt(0)!);
  const right = Array.from(b, (ch) => ch.codePointAt(0)!);
  for (let i = 0; i < Math.min(left.length, right.length); i++) {
    if (left[i] !== right[i]) return left[i]! - right[i]!;
  }
  return left.length - right.length;
}

export type CheckAstResult = { ok: true } | { ok: false; error: FormulaError };

/** `check_formula`: parse, then validate the text as is (no rewriting, no strip). */
export function checkFormulaAst(text: string): CheckAstResult {
  const parsed = parse(text);
  if (!parsed.ok) return parsed;
  const error = validateTree(parsed.tree);
  return error ? { ok: false, error } : { ok: true };
}

export type NormalizeResult =
  | { ok: true; normalized: string; accessedFields: AccessedFields }
  | { ok: false; error: FormulaError };

/** `normalize_formula`: parse, rewrite `product.x` to `product['x']`, ask the predicate, `ast.unparse`. */
export function normalizeFormula(
  text: string,
  fieldPredicate?: FormulaFieldPredicate,
): NormalizeResult {
  const parsed = parse(text);
  if (!parsed.ok) return parsed;
  const rewriter = new ProductUomFieldRewriter();
  rewriter.visit(parsed.tree);
  if (fieldPredicate) {
    for (const [model, fields] of rewriter.accessedFields) {
      for (const field of fields) {
        if (!fieldPredicate(model, field)) {
          return { ok: false, error: { code: 'field_not_accessible', params: { field } } };
        }
      }
    }
  }
  const accessedFields = { 'product.product': [] as string[], 'uom.uom': [] as string[] };
  for (const model of FORMULA_MODELS) {
    accessedFields[model] = [...(rewriter.accessedFields.get(model) ?? [])].sort(compareCodePoints);
  }
  return { ok: true, normalized: unparse(parsed.tree), accessedFields };
}

/** `str.strip()`: the characters Python's `str.isspace()` accepts (not U+FEFF, not U+200B). */
const isPySpace = (ch: string): boolean => {
  const code = ch.charCodeAt(0);
  return (
    (code >= 9 && code <= 13) ||
    (code >= 0x1c && code <= 0x20) ||
    code === 0x85 ||
    code === 0xa0 ||
    code === 0x1680 ||
    (code >= 0x2000 && code <= 0x200a) ||
    code === 0x2028 ||
    code === 0x2029 ||
    code === 0x202f ||
    code === 0x205f ||
    code === 0x3000
  );
};

export function pyStrip(text: string): string {
  let start = 0;
  let end = text.length;
  while (start < end && isPySpace(text[start]!)) start++;
  while (end > start && isPySpace(text[end - 1]!)) end--;
  return text.slice(start, end);
}

export interface CheckOptions {
  /** Absent means every field is accepted, like `field_predicate=None`. */
  fieldPredicate?: FormulaFieldPredicate;
}

export type CheckResult =
  | { ok: true; normalized: string; info: FormulaDecodedInfo }
  | { ok: false; error: FormulaError };

/**
 * `_check_and_normalize_formula`, the save-time check: `(formula or '0.0').strip()`, normalize with the
 * predicate, then `check_formula` on the normalized text. An empty or missing formula is `0.0`.
 */
export function checkFormula(
  text: string | null | undefined,
  options: CheckOptions = {},
): CheckResult {
  const stripped = pyStrip(text ? text : '0.0');
  const normalized = normalizeFormula(stripped, options.fieldPredicate);
  if (!normalized.ok) return normalized;
  const checked = checkFormulaAst(normalized.normalized);
  if (!checked.ok) return checked;
  return {
    ok: true,
    normalized: normalized.normalized,
    info: {
      jsFormula: normalized.normalized,
      pyFormula: normalized.normalized,
      productFields: normalized.accessedFields['product.product'],
      productUomFields: normalized.accessedFields['uom.uom'],
    },
  };
}

export type DecodedInfoResult =
  | { ok: true; info: FormulaDecodedInfo }
  | { ok: false; error: FormulaError };

/** `_compute_formula_decoded_info` for an `amount_type == 'code'` tax. */
export function formulaDecodedInfo(
  text: string | null | undefined,
  options: CheckOptions = {},
): DecodedInfoResult {
  const checked = checkFormula(text, options);
  return checked.ok ? { ok: true, info: checked.info } : checked;
}

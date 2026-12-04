// `account.tax._eval_tax_amount_formula` (`account_tax_python/models/account_tax.py`): the stored formula is
// checked again (`_check_and_normalize_formula`), the context is built from the fields it reads, and the
// normalized text is evaluated. `ZeroDivisionError` anywhere gives the float 0.0; every other failure,
// including the limits of `limits.ts`, is a typed error and never a partial value.
import { checkFormula } from './check';
import { buildContext, type FormulaContext } from './context';
import { evaluate } from './evaluator';
import { FormulaFailure, type FormulaError } from './errors';
import { Deadline } from './limits';
import { parseWithLimits } from './parse-limited';
import { PyZeroDivision, pyFloat, type PyValue } from './py-value';

export interface EvaluateOptions {
  /** Milliseconds, supplied by the caller (pkg-tax never reads the time). Absent: no time limit. */
  clock?: () => number;
  /**
   * The fields held by the `product` and `uom` dicts. `_get_tax_details` builds them once for all `code` taxes of
   * the computation (`_eval_taxes_computation_prepare_product_fields` is the union of their fields). Absent: the
   * fields of this formula.
   */
  contextFields?: { product: readonly string[]; uom: readonly string[] };
}

export type EvaluateResult = { ok: true; value: PyValue } | { ok: false; error: FormulaError };

export function evaluateFormula(
  formula: string | null | undefined,
  context: FormulaContext,
  options: EvaluateOptions = {},
): EvaluateResult {
  const deadline = new Deadline(options.clock);
  const checked = checkFormula(formula);
  if (!checked.ok) return checked;
  const parsed = parseWithLimits(checked.normalized);
  if (!parsed.ok) return parsed;
  try {
    const names = buildContext(
      context,
      options.contextFields?.product ?? checked.info.productFields,
      options.contextFields?.uom ?? checked.info.productUomFields,
    );
    return { ok: true, value: evaluate(parsed.tree.body, { names, deadline }) };
  } catch (error) {
    if (error instanceof PyZeroDivision) return { ok: true, value: pyFloat(0) };
    if (error instanceof FormulaFailure) return { ok: false, error: error.error };
    throw error;
  }
}

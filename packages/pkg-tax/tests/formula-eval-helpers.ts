// Helpers of the evaluator tests: a compact text form of a Python value, so that `-0.0`, nan and the
// int/float/bool distinction are compared exactly (`Object.is` semantics, never `==`).
import {
  evaluateFormula,
  type EvaluateOptions,
  type FormulaContext,
  type FormulaErrorCode,
  type PyValue,
} from '../formula';

export function showFloat(v: number): string {
  if (Number.isNaN(v)) return 'nan';
  if (Object.is(v, -0)) return '-0.0';
  return Number.isInteger(v) && Math.abs(v) < 1e21 ? `${v}.0` : String(v);
}

export function show(value: PyValue): string {
  switch (value.kind) {
    case 'int':
      return `int:${value.v}`;
    case 'float':
      return `float:${showFloat(value.v)}`;
    case 'bool':
      return value.v ? 'bool:True' : 'bool:False';
    case 'none':
      return 'None';
    case 'str':
      return `str:${value.v}`;
    case 'dict':
      return `dict:${value.entries.size}`;
  }
}

export const CONTEXT: FormulaContext = { priceUnit: 100, quantity: 2, base: 50 };

/** The value of a formula as text, or `error:<code>` for a typed error. */
export function run(
  formula: string,
  context: FormulaContext = CONTEXT,
  options?: EvaluateOptions,
): string {
  const result = evaluateFormula(formula, context, options);
  return result.ok ? show(result.value) : `error:${result.error.code}`;
}

export function errorCode(formula: string, options?: EvaluateOptions): FormulaErrorCode | null {
  const result = evaluateFormula(formula, CONTEXT, options);
  return result.ok ? null : result.error.code;
}

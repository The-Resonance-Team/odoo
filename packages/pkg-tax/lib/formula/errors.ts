// Typed errors of the formula module (ADR 0013). Odoo reports translated messages; here every failure
// is a code with parameters, and the vectors compare the decision and the code, never the text.

/** Codes used by the lexer and parser (A1), the validator (A2), the limits and the evaluator (B1). */
export type FormulaErrorCode =
  | 'invalid_formula' // SyntaxError or ValueError of `ast.parse`
  | 'unsupported_escape' // `\N{NAME}`: pkg-tax has no Unicode name table (docs/DIFF.md)
  | 'invalid_node' // param `node`: the AST class name
  | 'constant_type'
  | 'unknown_identifier' // param `name`
  | 'write_access'
  | 'unknown_function'
  | 'kwargs_not_allowed'
  | 'subscript_form'
  | 'field_not_accessible' // param `field`
  | 'non_primitive_context'
  | 'formula_too_long'
  | 'too_many_nodes'
  | 'nesting_too_deep'
  | 'evaluation_timeout'
  | 'type_error'
  | 'value_error'
  | 'key_error'
  | 'overflow_error'
  | 'unsupported_field_type';

export type FormulaErrorParams = Record<string, string | number>;

export interface FormulaError {
  code: FormulaErrorCode;
  params: FormulaErrorParams;
}

/** Thrown by `computeAll` when a `code` tax cannot be evaluated; it never computes partially. */
export class FormulaEvaluationError extends Error {
  readonly code: FormulaErrorCode;
  readonly params: FormulaErrorParams;

  constructor(code: FormulaErrorCode, params: FormulaErrorParams = {}) {
    super(`${code} ${JSON.stringify(params)}`);
    this.name = 'FormulaEvaluationError';
    this.code = code;
    this.params = params;
  }
}

/** Internal: thrown by the lexer and parser, turned into a `FormulaError` by `parseFormula`. */
export class FormulaFailure extends Error {
  readonly error: FormulaError;

  constructor(error: FormulaError) {
    super(error.code);
    this.name = 'FormulaFailure';
    this.error = error;
  }
}

/** A SyntaxError of CPython. `reason` is a short English hint for logs, not compared anywhere. */
export function syntaxError(reason: string, position?: number): never {
  const params: FormulaErrorParams = position === undefined ? { reason } : { reason, position };
  throw new FormulaFailure({ code: 'invalid_formula', params });
}

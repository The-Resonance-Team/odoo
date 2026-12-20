import { EeError } from './errors';
import { eeKmdExpression } from './kmd-report';

/** Values of report expressions, keyed `lineCode.expressionLabel` (missing reads as 0). */
export type EeKmdValues = Readonly<Record<string, number>>;

type Op = '+' | '-' | '*' | '/' | '(' | ')';

type Token =
  | { readonly kind: 'number'; readonly value: number }
  | { readonly kind: 'ref'; readonly line: string; readonly label: string }
  | { readonly kind: 'op'; readonly value: Op };

const isDigit = (char: string): boolean => char >= '0' && char <= '9';
const isIdentStart = (char: string): boolean => /[A-Za-z_]/.test(char);
const isIdent = (char: string): boolean => /[A-Za-z0-9_]/.test(char);
const OPS = new Set<Op>(['+', '-', '*', '/', '(', ')']);

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  while (index < source.length) {
    const char = source[index] as string;
    if (/\s/.test(char)) {
      index += 1;
      continue;
    }
    if (isDigit(char) || char === '.') {
      const match = /^\d+(?:\.\d+)?/.exec(source.slice(index));
      if (!match) throw new EeError('invalid_formula', `invalid_formula: ${source}`);
      tokens.push({ kind: 'number', value: Number(match[0]) });
      index += match[0].length;
      continue;
    }
    if (isIdentStart(char)) {
      let end = index + 1;
      while (end < source.length && isIdent(source[end] as string)) end += 1;
      const line = source.slice(index, end);
      if (source[end] !== '.') throw new EeError('invalid_formula', `invalid_formula: ${source}`);
      let labelEnd = end + 1;
      while (labelEnd < source.length && isIdent(source[labelEnd] as string)) labelEnd += 1;
      const label = source.slice(end + 1, labelEnd);
      if (!label) throw new EeError('invalid_formula', `invalid_formula: ${source}`);
      tokens.push({ kind: 'ref', line, label });
      index = labelEnd;
      continue;
    }
    if (OPS.has(char as Op)) {
      tokens.push({ kind: 'op', value: char as Op });
      index += 1;
      continue;
    }
    throw new EeError('invalid_formula', `invalid_formula: ${source}`);
  }
  return tokens;
}

function evaluateFormula(formula: string, values: EeKmdValues): number {
  const tokens = tokenize(formula);
  let position = 0;

  const peekOp = (): string | null => {
    const token = tokens[position];
    return token?.kind === 'op' ? token.value : null;
  };
  const expectOp = (op: string): void => {
    if (peekOp() !== op) throw new EeError('invalid_formula', `invalid_formula: ${formula}`);
    position += 1;
  };

  const factor = (): number => {
    const token = tokens[position];
    position += 1;
    if (!token) throw new EeError('invalid_formula', `invalid_formula: ${formula}`);
    if (token.kind === 'number') return token.value;
    if (token.kind === 'ref') return values[`${token.line}.${token.label}`] ?? 0;
    if (token.value === '(') {
      const value = expression();
      expectOp(')');
      return value;
    }
    if (token.value === '-') return -factor();
    throw new EeError('invalid_formula', `invalid_formula: ${formula}`);
  };

  const term = (): number => {
    let value = factor();
    while (peekOp() === '*' || peekOp() === '/') {
      const op = peekOp();
      position += 1;
      const right = factor();
      value = op === '*' ? value * right : value / right;
    }
    return value;
  };

  const expression = (): number => {
    let value = term();
    while (peekOp() === '+' || peekOp() === '-') {
      const op = peekOp();
      position += 1;
      const right = term();
      value = op === '+' ? value + right : value - right;
    }
    return value;
  };

  const value = expression();
  if (position !== tokens.length) {
    throw new EeError('invalid_formula', `invalid_formula: ${formula}`);
  }
  return value;
}

/**
 * The subformula subset used by the EE KMD report: if_above/if_below of a
 * currency amount. Above keeps a positive value and zeroes the rest, below the
 * opposite. Currency rounding is not applied (the caller owns it), and only
 * this subset is supported; editable/rounding external subformulas are not
 * arithmetic.
 */
export function eeKmdApplySubformula(subformula: string | null, value: number): number {
  if (subformula === null || subformula === '') return value;
  const match = /^if_(above|below)\(([A-Z]{3})\((-?\d+(?:\.\d+)?)\)\)$/.exec(subformula);
  if (!match) throw new EeError('unsupported_subformula', `unsupported_subformula: ${subformula}`);
  const threshold = Number(match[3]);
  if (match[1] === 'above') return value > threshold ? value : 0;
  return value < threshold ? value : 0;
}

/**
 * Evaluate one aggregation expression of the KMD report from supplied values.
 * The report engine's tax_tags/domain/external evaluation is not ported.
 */
export function eeKmdEvaluate(lineRef: string, label: string, values: EeKmdValues): number {
  const expression = eeKmdExpression(lineRef, label);
  if (!expression) {
    throw new EeError(
      'unknown_report_expression',
      `unknown_report_expression: ${lineRef}.${label}`,
    );
  }
  if (expression.engine !== 'aggregation') {
    throw new EeError(
      'not_aggregation_expression',
      `not_aggregation_expression: ${lineRef}.${label} is ${expression.engine}`,
    );
  }
  return eeKmdApplySubformula(expression.subformula, evaluateFormula(expression.formula, values));
}

export function eeKmdBalance(lineRef: string, values: EeKmdValues): number {
  return eeKmdEvaluate(lineRef, 'balance', values);
}

/**
 * Line 4, total VAT: the rate-weighted sum of lines 1, 1¹, 1², 2, 2¹, 2² and
 * 1 (24%) (account_tax_report_data.xml:278-294). The rates are the verbatim
 * formula coefficients, not a table of this module.
 */
export function eeKmdVatTotal(values: EeKmdValues): number {
  return eeKmdBalance('l10n_ee_vat_4', values);
}

/**
 * Line 12, VAT payable (if_above EUR 0), account_tax_report_data.xml:527-535.
 * The line has no code in the XML, so it is addressed by xmlid.
 */
export function eeKmdVatPayable(values: EeKmdValues): number {
  return eeKmdBalance('tax_report_line_12', values);
}

/** Line 13, overpaid VAT (if_above EUR 0 on the negated amount), :540-548. */
export function eeKmdVatOverpaid(values: EeKmdValues): number {
  return eeKmdBalance('tax_report_line_13', values);
}

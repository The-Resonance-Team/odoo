// Tables and string helpers of `ast.unparse` (CPython 3.12 `Lib/ast.py`, class `_Unparser`).
import type { BinOperator, CompareOperator, ConstantValue } from './ast';
import { hex, isPrintable, pyBytesRepr, pyFloatRepr, pyImagRepr, pyStrRepr } from './py-repr';

/** `_Precedence`: the enum values in order. */
export const P = {
  NAMED_EXPR: 1,
  TUPLE: 2,
  YIELD: 3,
  TEST: 4,
  OR: 5,
  AND: 6,
  NOT: 7,
  CMP: 8,
  EXPR: 9, // BOR
  BXOR: 10,
  BAND: 11,
  SHIFT: 12,
  ARITH: 13,
  TERM: 14,
  FACTOR: 15,
  POWER: 16,
  AWAIT: 17,
  ATOM: 18,
} as const;

/** `_Precedence.next()`: one level up, the top level stays. */
export const next = (precedence: number): number => Math.min(precedence + 1, P.ATOM);

export const BINOP: Record<BinOperator, { symbol: string; precedence: number }> = {
  Add: { symbol: '+', precedence: P.ARITH },
  Sub: { symbol: '-', precedence: P.ARITH },
  Mult: { symbol: '*', precedence: P.TERM },
  MatMult: { symbol: '@', precedence: P.TERM },
  Div: { symbol: '/', precedence: P.TERM },
  Mod: { symbol: '%', precedence: P.TERM },
  LShift: { symbol: '<<', precedence: P.SHIFT },
  RShift: { symbol: '>>', precedence: P.SHIFT },
  BitOr: { symbol: '|', precedence: P.EXPR },
  BitXor: { symbol: '^', precedence: P.BXOR },
  BitAnd: { symbol: '&', precedence: P.BAND },
  FloorDiv: { symbol: '//', precedence: P.TERM },
  Pow: { symbol: '**', precedence: P.POWER },
};

export const CMPOP: Record<CompareOperator, string> = {
  Eq: '==',
  NotEq: '!=',
  Lt: '<',
  LtE: '<=',
  Gt: '>',
  GtE: '>=',
  Is: 'is',
  IsNot: 'is not',
  In: 'in',
  NotIn: 'not in',
};

/** `_INFSTR`: an infinite float literal is written as an overflowing decimal literal. */
const INFSTR = '1e309';

/** `_write_constant` and the `u` prefix of `visit_Constant`. */
export function constantText(value: ConstantValue, kind: 'u' | null): string {
  const prefix = kind === 'u' ? 'u' : '';
  switch (value.type) {
    case 'int':
      return prefix + value.value.toString();
    case 'float':
      return (
        prefix +
        pyFloatRepr(value.value).replace('inf', INFSTR).replace('nan', `(${INFSTR}-${INFSTR})`)
      );
    case 'complex':
      return prefix + pyImagRepr(value.imag).replace('inf', INFSTR);
    case 'str':
      return prefix + pyStrRepr(value.codePoints);
    case 'bytes':
      return prefix + pyBytesRepr(value.value);
    case 'bool':
      return prefix + (value.value ? 'True' : 'False');
    case 'none':
      return prefix + 'None';
    case 'ellipsis':
      return '...';
  }
}

export const SINGLE_AND_MULTI_QUOTES = ["'", '"', '"""', "'''"];
export const MULTI_QUOTES = ['"""', "'''"];

/** `c.encode("unicode_escape")` of one code point. */
function unicodeEscape(cp: number): string {
  if (cp === 92) return '\\\\';
  if (cp === 9) return '\\t';
  if (cp === 10) return '\\n';
  if (cp === 13) return '\\r';
  if (cp <= 0xff) return `\\x${hex(cp, 2)}`;
  if (cp <= 0xffff) return `\\u${hex(cp, 4)}`;
  return `\\U${hex(cp, 8)}`;
}

/**
 * `_str_literal_helper` with `escape_special_whitespace=True` (its only use here, for f-string text):
 * the escaped text and the quote types that can hold it.
 */
export function strLiteralHelper(
  codePoints: readonly number[],
  quoteTypes: string[],
): [string, string[]] {
  let escaped = '';
  for (const cp of codePoints)
    escaped += cp === 92 || !isPrintable(cp) ? unicodeEscape(cp) : String.fromCodePoint(cp);
  let possible = quoteTypes;
  if (escaped.includes('\n')) possible = possible.filter((q) => MULTI_QUOTES.includes(q));
  possible = possible.filter((q) => !escaped.includes(q));
  if (possible.length === 0) {
    const literal = pyStrRepr(codePoints);
    const quote = quoteTypes.find((q) => q.includes(literal[0]!)) ?? literal[0]!;
    return [literal.slice(1, -1), [quote]];
  }
  if (escaped !== '') {
    const last = escaped.at(-1)!;
    // Prefer '''"''' over """\"""": a quote type that starts like the last character goes last.
    const rank = (q: string): number => (q[0] === last ? 1 : 0);
    possible = [...possible].sort((a, b) => rank(a) - rank(b));
    if (possible[0]![0] === last) escaped = `${escaped.slice(0, -1)}\\${last}`;
  }
  return [escaped, possible];
}

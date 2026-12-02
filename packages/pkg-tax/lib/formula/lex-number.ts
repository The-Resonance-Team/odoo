// Numeric literals as CPython 3.12's tokenizer (Parser/tokenizer.c `tok_get_normal_mode`) accepts them,
// with the same placement of underscores, the same rejection of leading zeros and of a literal glued to
// an identifier (`1a`), and the same exception for a literal followed by a keyword (`1if x else 2`).
import { syntaxError } from './errors';
import { decimalToDouble } from './float-conversion';
import { isIdentifierChar } from './lex-identifier';

export type NumberValue =
  | { type: 'int'; value: bigint }
  | { type: 'float'; value: number }
  | { type: 'complex'; imag: number };

// CPython refuses to convert a decimal int literal of more digits (sys.int_info.default_max_str_digits).
const MAX_INT_DIGITS = 4300;

export interface LexedNumber {
  end: number;
  value: NumberValue;
}

const isDigit = (c: string | undefined): boolean => c !== undefined && c >= '0' && c <= '9';
const isHexDigit = (c: string | undefined): boolean => c !== undefined && /^[0-9a-fA-F]$/.test(c);
const isOctDigit = (c: string | undefined): boolean => c !== undefined && c >= '0' && c <= '7';
const isBinDigit = (c: string | undefined): boolean => c === '0' || c === '1';

/** The characters after a number: an identifier character is an error unless a keyword follows. */
function verifyEnd(src: string, i: number, kind: string): void {
  const c = src[i];
  if (c === undefined) return;
  const next = src[i + 1];
  const keyword =
    (c === 'a' && src.startsWith('nd', i + 1)) ||
    (c === 'e' && src.startsWith('lse', i + 1)) ||
    (c === 'f' && src.startsWith('or', i + 1)) ||
    (c === 'i' && (next === 'n' || next === 'f' || next === 's')) ||
    (c === 'o' && src.startsWith('r', i + 1)) ||
    (c === 'n' && src.startsWith('ot', i + 1));
  if (!keyword && isIdentifierChar(c)) syntaxError(`invalid ${kind} literal`, i);
}

/** Digits with single underscores between them, from the digit at `i`; returns the end index. */
function decimalTail(src: string, i: number): number {
  for (;;) {
    while (isDigit(src[i])) i++;
    if (src[i] !== '_') return i;
    i++;
    if (!isDigit(src[i])) syntaxError('invalid decimal literal', i);
  }
}

/** `0x`, `0o` and `0b` literals: digits with single underscores, nothing else glued to them. */
function radixInteger(src: string, start: number): LexedNumber {
  const marker = src[start + 1]!.toLowerCase();
  const [valid, kind] =
    marker === 'x'
      ? [isHexDigit, 'hexadecimal']
      : marker === 'o'
        ? [isOctDigit, 'octal']
        : [isBinDigit, 'binary'];
  let i = start + 2;
  for (;;) {
    if (src[i] === '_') i++;
    if (!valid(src[i])) syntaxError(`invalid ${kind} literal`, i);
    do i++;
    while (valid(src[i]));
    if (src[i] !== '_') break;
  }
  if (marker !== 'x' && isDigit(src[i])) syntaxError(`invalid digit in ${kind} literal`, i);
  verifyEnd(src, i, kind);
  return { end: i, value: { type: 'int', value: BigInt(src.slice(start, i).replaceAll('_', '')) } };
}

function decimalInt(literal: string): bigint {
  const digits = literal.replaceAll('_', '');
  if (digits.length > MAX_INT_DIGITS)
    syntaxError('Exceeds the limit (4300 digits) for integer conversion');
  return BigInt(digits);
}

/** The value of decimal text such as `1.5e-3`, `.5` or `5.` (underscores removed, no suffix). */
function decimalValue(text: string): number {
  const [mantissa, exponentText] = text.toLowerCase().split('e') as [string, string | undefined];
  const [integer = '', fraction = ''] = mantissa.split('.');
  let exponent = 0;
  if (exponentText !== undefined) {
    const sign = exponentText.startsWith('-') ? -1 : 1;
    const digits = exponentText.replace(/^[+-]/, '').replace(/^0+(?=\d)/, '');
    // An exponent beyond 7 digits is saturated: the value is infinite or zero either way.
    exponent = sign * (digits.length > 7 ? 10_000_000 : parseInt(digits, 10));
  }
  return decimalToDouble(BigInt(`${integer}${fraction}` || '0'), exponent - fraction.length);
}

/** After the integer part: `.`, exponent, imaginary suffix, or the end of the literal. */
function floatOrImaginary(src: string, start: number, at: number, dotSeen = false): LexedNumber {
  let i = at;
  if (!dotSeen && src[i] === '.') {
    i++;
    if (isDigit(src[i])) i = decimalTail(src, i);
  }
  if (src[i] === 'e' || src[i] === 'E') {
    const e = i;
    i++;
    if (src[i] === '+' || src[i] === '-') {
      i++;
      if (!isDigit(src[i])) syntaxError('invalid decimal literal', i);
      i = decimalTail(src, i);
    } else if (!isDigit(src[i])) {
      verifyEnd(src, e, 'decimal'); // `1else`: the number ends before the `e`
      const text = src.slice(start, e).replaceAll('_', '');
      return {
        end: e,
        value: /^\d+$/.test(text)
          ? { type: 'int', value: decimalInt(text) }
          : { type: 'float', value: decimalValue(text) },
      };
    } else {
      i = decimalTail(src, i);
    }
  }
  const text = src.slice(start, i).replaceAll('_', '');
  if (src[i] === 'j' || src[i] === 'J') {
    verifyEnd(src, i + 1, 'imaginary');
    return { end: i + 1, value: { type: 'complex', imag: decimalValue(text) } };
  }
  verifyEnd(src, i, 'decimal');
  return { end: i, value: { type: 'float', value: decimalValue(text) } };
}

function isFloatOrImaginaryNext(c: string | undefined): boolean {
  return c === '.' || c === 'e' || c === 'E' || c === 'j' || c === 'J';
}

/** Lexes the number at `start` (a digit, or `.` followed by a digit). */
export function lexNumber(src: string, start: number): LexedNumber {
  if (src[start] === '.') return floatOrImaginary(src, start, decimalTail(src, start + 1), true);
  if (src[start] === '0') {
    const marker = src[start + 1];
    if (marker !== undefined && 'xXoObB'.includes(marker)) return radixInteger(src, start);
    // Zeros (and underscores between them), then maybe more digits: only legal in a float or imaginary.
    let i = start + 1;
    for (;;) {
      if (src[i] === '_') {
        i++;
        if (!isDigit(src[i])) syntaxError('invalid decimal literal', i);
      }
      if (src[i] !== '0') break;
      i++;
    }
    const nonzero = isDigit(src[i]);
    if (nonzero) i = decimalTail(src, i);
    if (isFloatOrImaginaryNext(src[i])) return floatOrImaginary(src, start, i);
    if (nonzero) syntaxError('leading zeros in decimal integer literals are not permitted', start);
    verifyEnd(src, i, 'decimal');
    return { end: i, value: { type: 'int', value: 0n } };
  }
  const i = decimalTail(src, start);
  if (isFloatOrImaginaryNext(src[i])) return floatOrImaginary(src, start, i);
  verifyEnd(src, i, 'decimal');
  return { end: i, value: { type: 'int', value: decimalInt(src.slice(start, i)) } };
}

// Identifiers as CPython 3.12 tokenizes them: any run of ASCII letters, digits, `_` and non-ASCII
// characters is a candidate, which must then be a valid Python identifier (XID_Start / XID_Continue)
// and is NFKC-normalised by the parser. Keywords are recognised on the raw text, before normalisation,
// so a fullwidth `ｉｆ` is a plain name (it normalises to `if`, as in CPython).
import { syntaxError } from './errors';

export const KEYWORDS: ReadonlySet<string> = new Set([
  'False',
  'None',
  'True',
  'and',
  'as',
  'assert',
  'async',
  'await',
  'break',
  'class',
  'continue',
  'def',
  'del',
  'elif',
  'else',
  'except',
  'finally',
  'for',
  'from',
  'global',
  'if',
  'import',
  'in',
  'is',
  'lambda',
  'nonlocal',
  'not',
  'or',
  'pass',
  'raise',
  'return',
  'try',
  'while',
  'with',
  'yield',
]);

const XID_START = /^[\p{XID_Start}_]$/u;
const XID_CONTINUE = /^\p{XID_Continue}$/u;

/** `c` is a potential identifier start in CPython's tokenizer: ASCII letter, `_` or any non-ASCII. */
export function isIdentifierStart(c: string): boolean {
  return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c === '_' || c > '\u007f';
}

/** `c` is a potential identifier character: a start character or an ASCII digit. */
export function isIdentifierChar(c: string): boolean {
  return isIdentifierStart(c) || (c >= '0' && c <= '9');
}

/** End index of the identifier candidate starting at `start`. */
export function scanIdentifier(src: string, start: number): number {
  let i = start;
  while (i < src.length && isIdentifierChar(src[i]!)) i++;
  return i;
}

/** Throws unless every character is valid at its place (`PyUnicode_IsIdentifier`). */
export function verifyIdentifier(text: string, position: number): void {
  let first = true;
  for (const ch of text) {
    if (!(first ? XID_START : XID_CONTINUE).test(ch)) syntaxError('invalid character', position);
    first = false;
  }
}

/** The identifier the parser stores: NFKC for non-ASCII text, ASCII unchanged. */
export function normalizeIdentifier(text: string): string {
  return /[\u0080-\uffff]/.test(text) ? text.normalize('NFKC') : text;
}

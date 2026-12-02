// String literals as CPython 3.12 scans them: prefixes, quotes, escapes that hide the quote, triple
// quotes, and f-strings (PEP 701: replacement fields hold arbitrary expressions, including strings with
// the same quote and newlines). The scanner finds the end of the literal and, for f-strings, splits it
// into literal text and replacement fields; the parser parses the field expressions and decodes text.
// A `\N{NAME}` escape in a str literal is rejected here: pkg-tax has no Unicode name table.
import { FormulaFailure, syntaxError } from './errors';
import { isIdentifierStart, scanIdentifier } from './lex-identifier';

export type FStringPart =
  | { type: 'literal'; text: string }
  | {
      type: 'field';
      expression: string;
      /** `f'{x=}'`: the literal text `x=` (source text up to and after the `=`), else null. */
      debugText: string | null;
      conversion: 's' | 'r' | 'a' | null;
      spec: FStringPart[] | null;
    };

export interface StringToken {
  end: number;
  /** First character of the prefix is a lowercase `u` (`Constant.kind == 'u'`). */
  unicodePrefix: boolean;
  raw: boolean;
  bytes: boolean;
  /** Text between the quotes of a plain string. */
  body: string;
  /** Parts of an f-string; null for other strings. */
  parts: FStringPart[] | null;
}

const PREFIX = /^(?:[bB][rR]?|[rR][bBfF]?|[uU]|[fF][rR]?)$/;

/** Length of the prefix when a string literal starts at `i` (0 for a bare quote), else -1. */
export function stringPrefixLength(src: string, i: number): number {
  let j = i;
  while (j < i + 2 && /^[a-zA-Z]$/.test(src[j] ?? '')) j++;
  const quote = src[j];
  if (quote !== "'" && quote !== '"') return -1;
  return j === i || PREFIX.test(src.slice(i, j)) ? j - i : -1;
}

function unsupportedEscape(src: string, at: number): never {
  const close = src.indexOf('}', at);
  const escape = src[at + 2] === '{' && close !== -1 ? src.slice(at, close + 1) : '\\N';
  throw new FormulaFailure({ code: 'unsupported_escape', params: { escape } });
}

interface Quote {
  char: string;
  triple: boolean;
  raw: boolean;
  bytes: boolean;
}

/** Scans a str or bytes literal body from `i`; returns the index of the closing quote(s). */
function scanPlain(src: string, start: number, q: Quote): number {
  const closing = q.char.repeat(q.triple ? 3 : 1);
  let i = start;
  for (;;) {
    const c = src[i];
    if (c === undefined || (!q.triple && c === '\n'))
      syntaxError('unterminated string literal', start);
    if (c === '\\') {
      if (src[i + 1] === 'N' && !q.raw && !q.bytes) unsupportedEscape(src, i);
      i += 2;
    } else if (src.startsWith(closing, i)) {
      return i;
    } else {
      i++;
    }
  }
}

/** Replacement fields may nest in format specs only this deep (CPython `MAX_EXPR_NESTING`). */
const MAX_FIELD_NESTING = 3;

const OPENERS: Record<string, string> = { '(': ')', '[': ']', '{': '}' };

/** Index after the nested expression text of a replacement field and the terminator found. */
function scanFieldExpression(src: string, start: number): number {
  const stack: string[] = [];
  let i = start;
  for (;;) {
    const c = src[i];
    if (c === undefined) syntaxError("f-string: expecting '}'", start);
    if (stack.length === 0) {
      if (c === '}' || c === ':') return i;
      if (c === '!' && src[i + 1] !== '=') return i;
      if (c === '=' && src[i + 1] !== '=' && !'=!<>'.includes(src[i - 1] ?? '')) return i;
    }
    if (c === '#') {
      while (i < src.length && src[i] !== '\n') i++;
    } else if (c === '\\') {
      i += 2;
    } else if (c in OPENERS) {
      stack.push(OPENERS[c]!);
      i++;
    } else if (c === ')' || c === ']' || c === '}') {
      if (stack.pop() !== c) syntaxError(`f-string: unmatched '${c}'`, i);
      i++;
    } else if (isIdentifierStart(c) || c === "'" || c === '"') {
      const prefix = stringPrefixLength(src, i);
      i = prefix >= 0 ? scanString(src, i).end : scanIdentifier(src, i);
    } else {
      i++;
    }
  }
}

/** One replacement field; `i` is just after its `{`. Returns the field and the index after its `}`. */
function scanField(src: string, i: number, q: Quote, depth: number): [FStringPart, number] {
  if (depth > MAX_FIELD_NESTING) syntaxError('f-string: expressions nested too deeply', i);
  const exprEnd = scanFieldExpression(src, i);
  const expression = src.slice(i, exprEnd);
  let at = exprEnd;
  let debugText: string | null = null;
  if (src[at] === '=') {
    // CPython 3.12 fails to build the AST of a `=` field nested in a format spec (a ValueError).
    if (depth > 1) syntaxError('f-string: self-documenting expression in a format spec', at);
    at++;
    while (/^\s$/.test(src[at] ?? '')) at++;
    debugText = src.slice(i, at);
  }
  let conversion: 's' | 'r' | 'a' | null = null;
  if (src[at] === '!') {
    const letter = src[at + 1];
    if (letter !== 's' && letter !== 'r' && letter !== 'a')
      syntaxError('f-string: invalid conversion character', at);
    conversion = letter;
    at += 2;
    while (/^\s$/.test(src[at] ?? '')) at++;
  }
  let spec: FStringPart[] | null = null;
  if (src[at] === ':') {
    [spec, at] = scanFText(src, at + 1, q, depth);
    // A raw newline ends the spec of a one-line f-string; the tokens that follow, up to the `}`, are
    // read in expression mode and may still be replacement fields of the spec.
    for (;;) {
      while (/^\s$/.test(src[at] ?? '')) at++;
      if (src[at] !== '{') break;
      const [field, after] = scanField(src, at + 1, q, depth + 1);
      spec.push(field);
      at = after;
    }
  }
  if (src[at] !== '}') syntaxError("f-string: expecting '}'", at);
  return [{ type: 'field', expression, debugText, conversion, spec }, at + 1];
}

/**
 * Literal text and replacement fields of an f-string from `i`, up to the closing quote (top level) or
 * the `}` that ends a format spec. Returns the parts and the index of that terminator.
 */
function scanFText(src: string, i: number, q: Quote, specDepth: number): [FStringPart[], number] {
  const inSpec = specDepth > 0;
  const closing = q.char.repeat(q.triple ? 3 : 1);
  const parts: FStringPart[] = [];
  let text = '';
  const flush = () => {
    if (text !== '') parts.push({ type: 'literal', text });
    text = '';
  };
  for (;;) {
    const c = src[i];
    if (inSpec && c === '\n' && !q.triple) {
      flush(); // CPython 3.12 ends a format spec at a raw newline of a one-line f-string
      return [parts, i];
    }
    if (c === undefined || (!q.triple && c === '\n'))
      syntaxError('unterminated f-string literal', i);
    if (src.startsWith(closing, i)) {
      if (inSpec) syntaxError("f-string: expecting '}'", i);
      flush();
      return [parts, i];
    }
    if (c === '\\') {
      const next = src[i + 1];
      if (next === '{' || next === '}') {
        text += c;
        i++;
      } else {
        if (next === 'N' && !q.raw) unsupportedEscape(src, i);
        text += c + (next ?? '');
        i += 2;
      }
    } else if (c === '{' && !inSpec && src[i + 1] === '{') {
      text += '{';
      i += 2;
    } else if (c === '{') {
      flush();
      const [field, after] = scanField(src, i + 1, q, specDepth + 1);
      parts.push(field);
      i = after;
    } else if (c === '}' && inSpec) {
      flush();
      return [parts, i];
    } else if (c === '}') {
      if (src[i + 1] !== '}') syntaxError("f-string: single '}' is not allowed", i);
      text += '}';
      i += 2;
    } else {
      text += c;
      i++;
    }
  }
}

/** Scans the string literal (prefix, quotes, body) starting at `start`. */
export function scanString(src: string, start: number): StringToken {
  const prefixLength = stringPrefixLength(src, start);
  if (prefixLength < 0) syntaxError('invalid string prefix', start);
  const prefix = src.slice(start, start + prefixLength).toLowerCase();
  const char = src[start + prefixLength]!;
  const triple = src.startsWith(char.repeat(3), start + prefixLength);
  const q: Quote = { char, triple, raw: prefix.includes('r'), bytes: prefix.includes('b') };
  const bodyStart = start + prefixLength + (triple ? 3 : 1);
  const unicodePrefix = src[start] === 'u';
  const closeLength = triple ? 3 : 1;
  if (prefix.includes('f')) {
    const [parts, close] = scanFText(src, bodyStart, q, 0);
    return { end: close + closeLength, unicodePrefix, raw: q.raw, bytes: false, body: '', parts };
  }
  const close = scanPlain(src, bodyStart, q);
  const body = src.slice(bodyStart, close);
  return { end: close + closeLength, unicodePrefix, raw: q.raw, bytes: q.bytes, body, parts: null };
}

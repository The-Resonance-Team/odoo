// Tokenizer for `ast.parse(text, mode="eval")` as CPython 3.12 tokenizes it. Accepts exactly the
// source that CPython tokenizes without error: newlines are translated, layout is the one of a single
// logical line (leading indentation is an error, as are further statements), brackets suspend
// newlines, `\` continues a line, and every token is checked like Parser/tokenizer.c does.
import { syntaxError } from './errors';
import {
  isIdentifierStart,
  KEYWORDS,
  normalizeIdentifier,
  scanIdentifier,
  verifyIdentifier,
} from './lex-identifier';
import { lexNumber, type NumberValue } from './lex-number';
import { scanString, stringPrefixLength, type StringToken } from './lex-string';

export type Token =
  | { type: 'NAME'; value: string; position: number }
  | { type: 'KEYWORD'; value: string; position: number }
  | { type: 'NUMBER'; number: NumberValue; position: number }
  | { type: 'STRING'; string: StringToken; position: number }
  | { type: 'OP'; value: string; position: number }
  | { type: 'NEWLINE'; position: number }
  | { type: 'ENDMARKER'; position: number };

const MAX_BRACKET_LEVEL = 200; // MAXLEVEL of the CPython tokenizer
const TAB_SIZE = 8;

const OPERATORS = [
  ...['**=', '//=', '>>=', '<<=', '...'],
  ...[
    '!=',
    '%=',
    '&=',
    '**',
    '*=',
    '+=',
    '-=',
    '->',
    '//',
    '/=',
    ':=',
    '<<',
    '<=',
    '<>',
    '==',
    '>=',
  ],
  ...['>>', '@=', '^=', '|='],
  ...'%&()*+,-./:;<=>@[]^{|}~'.split(''),
];
const CLOSER: Record<string, string> = { ')': '(', ']': '[', '}': '{' };

const LONE_SURROGATE = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;
const isDigit = (c: string | undefined): boolean => c !== undefined && c >= '0' && c <= '9';

/**
 * CPython reads source text with `\r\n` and lone `\r` as `\n`, and fakes a newline at the end of the
 * last line. It does not fake one after a last line of only blanks, which is then an indent error.
 */
function normalizeNewlines(source: string): string {
  const text = source.replace(/\r\n?/g, '\n');
  return text.endsWith('\n') || /(?:^|\n)[ \t\f]+$/.test(text) ? text : `${text}\n`;
}

/** `i` is at a backslash: it must be followed by a newline and more input (`tok_continuation_line`). */
function continuationEnd(src: string, i: number, nested: boolean): number {
  if (src[i + 1] !== '\n') syntaxError('unexpected character after line continuation character', i);
  if (i + 2 >= src.length && !nested) syntaxError('unexpected EOF while parsing', i);
  return i + 2;
}

class Tokenizer {
  readonly tokens: Token[] = [];
  private i = 0;
  private readonly brackets: string[] = [];
  private lineHasTokens = false;
  private finished = false; // the logical line is complete: only blank lines may follow

  constructor(
    private readonly src: string,
    private readonly nested: boolean,
  ) {}

  run(): Token[] {
    let atLineStart = !this.nested;
    for (;;) {
      if (atLineStart && this.brackets.length === 0) this.lineStart();
      atLineStart = false;
      const c = this.src[this.i];
      if (c === undefined) break;
      if (c === ' ' || c === '\t' || c === '\f') {
        this.i++;
      } else if (c === '#') {
        while (this.i < this.src.length && this.src[this.i] !== '\n') this.i++;
      } else if (c === '\n') {
        this.i++;
        if (this.brackets.length === 0 && !this.nested && this.lineHasTokens) {
          this.tokens.push({ type: 'NEWLINE', position: this.i - 1 });
          this.lineHasTokens = false;
          this.finished = true;
        }
        atLineStart = !this.nested;
      } else if (c === '\\') {
        this.i = continuationEnd(this.src, this.i, this.nested);
      } else {
        this.token(c);
      }
    }
    if (this.brackets.length > 0) syntaxError(`'${this.brackets.at(-1)}' was never closed`);
    this.tokens.push({ type: 'ENDMARKER', position: this.i });
    return this.tokens;
  }

  /** Indentation of a new line (`tok_get_normal_mode`): blank lines are skipped, others start at 0. */
  private lineStart(): void {
    const src = this.src;
    let col = 0;
    let continuationCol = 0;
    for (;;) {
      const c = src[this.i];
      if (c === ' ') col++;
      else if (c === '\t') col = (Math.floor(col / TAB_SIZE) + 1) * TAB_SIZE;
      else if (c === '\f') col = 0;
      else if (c === '\\') {
        continuationCol = continuationCol || col;
        this.i = continuationEnd(src, this.i, this.nested);
        continue;
      } else break;
      this.i++;
    }
    const c = src[this.i];
    if (c === '#' || c === '\n') return;
    if (c === undefined && col === 0 && continuationCol === 0) return;
    if (this.finished) syntaxError('invalid syntax', this.i);
    if ((continuationCol || col) > 0) syntaxError('unexpected indent', this.i);
  }

  private push(token: Token): void {
    this.tokens.push(token);
    this.lineHasTokens = true;
  }

  private token(c: string): void {
    const src = this.src;
    const start = this.i;
    if (isIdentifierStart(c)) {
      if (stringPrefixLength(src, start) >= 0) return this.string(start);
      const end = scanIdentifier(src, start);
      const raw = src.slice(start, end);
      this.i = end;
      if (KEYWORDS.has(raw)) return this.push({ type: 'KEYWORD', value: raw, position: start });
      if (/[\u0080-\uffff]/.test(raw)) verifyIdentifier(raw, start);
      return this.push({ type: 'NAME', value: normalizeIdentifier(raw), position: start });
    }
    if (isDigit(c) || (c === '.' && isDigit(src[start + 1]))) {
      const { end, value } = lexNumber(src, start);
      this.i = end;
      return this.push({ type: 'NUMBER', number: value, position: start });
    }
    if (c === "'" || c === '"') return this.string(start);
    const op = OPERATORS.find((candidate) => src.startsWith(candidate, start));
    if (op === undefined) syntaxError(`invalid character '${c}'`, start);
    this.bracket(op, start);
    this.i = start + op.length;
    this.push({ type: 'OP', value: op, position: start });
  }

  private string(start: number): void {
    const string = scanString(this.src, start);
    this.i = string.end;
    this.push({ type: 'STRING', string, position: start });
  }

  private bracket(op: string, position: number): void {
    if (op === '(' || op === '[' || op === '{') {
      if (this.brackets.length >= MAX_BRACKET_LEVEL)
        syntaxError('too many nested parentheses', position);
      this.brackets.push(op);
    } else if (op in CLOSER) {
      const open = this.brackets.pop();
      if (open === undefined) syntaxError(`unmatched '${op}'`, position);
      if (open !== CLOSER[op])
        syntaxError(`closing parenthesis '${op}' does not match '${open}'`, position);
    }
  }
}

/**
 * Tokens of a formula as `ast.parse(mode="eval")` sees them. `nested` tokenizes the text of an f-string
 * replacement field: it is inside implicit parentheses, so newlines and indentation do not matter.
 */
export function tokenize(source: string, nested = false): Token[] {
  const src = nested ? source : normalizeNewlines(source);
  if (src.includes('\u0000')) syntaxError('source code string cannot contain null bytes');
  if (LONE_SURROGATE.test(src)) syntaxError('surrogates not allowed');
  return new Tokenizer(src, nested).run();
}

// Port of the domain evaluation BoardArchParser.parse performs on an
// action's `domain` attribute: `new Domain(domain).toList()`.
// Sources: odoo-old/addons/board/static/src/board_view.js:43-48 and the web
// client's domain/py_js modules (apps/web/web/core/domain.js,
// py_js/py_parser.js, py_js/py_interpreter.js).
//
// Only literal Python values are evaluated: lists, tuples, strings, numbers,
// booleans and None. Names (uid, context_today, ...) raise the same
// "Name '...' is not defined" error the empty evaluation context produces;
// builtins, calls, dicts and operators are not ported (see docs/diff/board.md).

import { BoardError } from './errors';

export type BoardDomainValue = string | number | boolean | null | BoardDomainValue[];

export type BoardDomain = BoardDomainValue[];

class DomainParser {
  index = 0;

  constructor(readonly source: string) {}

  get done(): boolean {
    return this.index >= this.source.length;
  }

  peek(): string {
    return this.source[this.index] ?? '';
  }

  skipWhitespace(): void {
    while (!this.done && /\s/.test(this.peek())) {
      this.index += 1;
    }
  }

  error(detail: string): BoardError {
    return new BoardError('invalid-domain', `invalid domain ${this.source}: ${detail}`);
  }

  readName(): string {
    const start = this.index;
    while (!this.done && /[A-Za-z0-9_]/.test(this.peek())) {
      this.index += 1;
    }
    if (this.index === start) {
      throw this.error(`unexpected character '${this.peek()}'`);
    }
    return this.source.slice(start, this.index);
  }

  parseValue(): BoardDomainValue {
    this.skipWhitespace();
    const char = this.peek();
    if (char === '[' || char === '(') {
      return this.parseSequence(char, char === '[' ? ']' : ')');
    }
    if (char === '"' || char === "'") {
      return this.parseString();
    }
    if (char === '-' || char === '+') {
      this.index += 1;
      this.skipWhitespace();
      const value = this.parseNumber();
      return char === '-' ? -value : value;
    }
    if (/[0-9]/.test(char)) {
      return this.parseNumber();
    }
    const name = this.readName();
    if (name === 'True') {
      return true;
    }
    if (name === 'False') {
      return false;
    }
    if (name === 'None') {
      return null;
    }
    throw this.error(`Name '${name}' is not defined`);
  }

  private parseSequence(open: string, close: string): BoardDomainValue[] {
    this.index += 1;
    const values: BoardDomainValue[] = [];
    for (;;) {
      this.skipWhitespace();
      if (this.peek() === close) {
        this.index += 1;
        return values;
      }
      if (this.done) {
        throw this.error(`unterminated '${open}'`);
      }
      values.push(this.parseValue());
      this.skipWhitespace();
      if (this.peek() === ',') {
        this.index += 1;
        continue;
      }
      if (this.peek() === close) {
        this.index += 1;
        return values;
      }
      throw this.error(`expected ',' or '${close}'`);
    }
  }

  private parseNumber(): number {
    const start = this.index;
    while (/[0-9]/.test(this.peek())) {
      this.index += 1;
    }
    if (this.peek() === '.') {
      this.index += 1;
      while (/[0-9]/.test(this.peek())) {
        this.index += 1;
      }
    }
    if (this.peek() === 'e' || this.peek() === 'E') {
      this.index += 1;
      if (this.peek() === '-' || this.peek() === '+') {
        this.index += 1;
      }
      while (/[0-9]/.test(this.peek())) {
        this.index += 1;
      }
    }
    const text = this.source.slice(start, this.index);
    if (text === '' || text === '.') {
      throw this.error('expected a number');
    }
    return Number(text);
  }

  private parseString(): string {
    const quote = this.peek();
    this.index += 1;
    let value = '';
    while (!this.done) {
      const char = this.source[this.index];
      this.index += 1;
      if (char === quote) {
        return value;
      }
      if (char !== '\\') {
        value += char;
        continue;
      }
      if (this.done) {
        break;
      }
      const escape = this.source[this.index];
      this.index += 1;
      switch (escape) {
        case 'n':
          value += '\n';
          break;
        case 'r':
          value += '\r';
          break;
        case 't':
          value += '\t';
          break;
        case 'b':
          value += '\b';
          break;
        case 'f':
          value += '\f';
          break;
        case 'v':
          value += '\v';
          break;
        case 'x': {
          const hex = this.source.slice(this.index, this.index + 2);
          this.index += 2;
          value += String.fromCodePoint(Number.parseInt(hex, 16));
          break;
        }
        case 'u': {
          const hex = this.source.slice(this.index, this.index + 4);
          this.index += 4;
          value += String.fromCodePoint(Number.parseInt(hex, 16));
          break;
        }
        default:
          // Python keeps the backslash for unknown escapes: '\d' is two chars.
          value += escape === undefined ? '' : `\\${escape}`;
      }
    }
    throw this.error('unterminated string');
  }
}

/**
 * `new Domain(domain).toList()` (board_view.js:43-48): evaluate the Python
 * literal domain, then normalize it like normalizeDomainAST
 * (apps/web/web/core/domain.js): an implicit AND operator is prefixed for
 * every missing segment, and an unbalanced domain is invalid.
 */
export function parseBoardDomain(source: string): BoardDomain {
  const parser = new DomainParser(source);
  const value = parser.parseValue();
  parser.skipWhitespace();
  if (!parser.done) {
    throw parser.error('trailing characters');
  }
  if (!Array.isArray(value)) {
    throw parser.error('a domain must be a list');
  }
  return normalizeBoardDomain(value);
}

function normalizeBoardDomain(domain: BoardDomainValue[]): BoardDomain {
  if (domain.length === 0) {
    return domain;
  }
  let expected = 1;
  for (const child of domain) {
    if (typeof child === 'string') {
      if (child === '&' || child === '|') {
        expected += 1;
      } else if (child !== '!') {
        throw new BoardError('invalid-domain', 'Invalid domain AST');
      }
    } else if (Array.isArray(child)) {
      if (child.length !== 3) {
        throw new BoardError('invalid-domain', 'Invalid domain AST');
      }
      expected -= 1;
    } else {
      throw new BoardError('invalid-domain', 'Invalid domain AST');
    }
  }
  const values = [...domain];
  while (expected < 0) {
    expected += 1;
    values.unshift('&');
  }
  if (expected > 0) {
    throw new BoardError('invalid-domain', `invalid domain (missing ${expected} segment(s))`);
  }
  return values;
}

// A small ast.literal_eval for the employee domain field.
// Source: CPython ast.literal_eval, used by
// odoo-old/addons/hr_work_entry/models/hr_time_rule.py:322-335 (pinned
// 67611077d3ee). Domains are Python literals: lists and tuples of strings,
// numbers, booleans and None. The parser is intentionally narrow; unsupported
// syntax throws, as literal_eval does for non-literals.

class LiteralParser {
  private index = 0;
  private readonly text: string;

  constructor(text: string) {
    this.text = text;
  }

  parse(): unknown {
    const value = this.parseValue();
    this.skipWhitespace();
    if (this.index !== this.text.length) {
      throw new Error(`unexpected character at position ${this.index}`);
    }
    return value;
  }

  private skipWhitespace(): void {
    while (this.index < this.text.length && /\s/.test(this.text[this.index])) {
      this.index += 1;
    }
  }

  private parseValue(): unknown {
    this.skipWhitespace();
    const character = this.text[this.index];
    if (character === undefined) {
      throw new Error('unexpected end of input');
    }
    if (character === '[') return this.parseSequence('[', ']');
    if (character === '(') return this.parseParenthesized();
    if (character === '{') return this.parseBraces();
    if (character === "'" || character === '"') return this.parseString(character);
    if (character === '-' || character === '+' || /[0-9]/.test(character)) {
      return this.parseNumber();
    }
    if (/[A-Za-z_]/.test(character)) return this.parseName();
    throw new Error(`malformed node or string at position ${this.index}`);
  }

  private parseSequence(open: string, close: string): unknown[] {
    if (this.text[this.index] !== open) throw new Error('expected sequence');
    this.index += 1;
    const items: unknown[] = [];
    this.skipWhitespace();
    if (this.text[this.index] === close) {
      this.index += 1;
      return items;
    }
    for (;;) {
      items.push(this.parseValue());
      this.skipWhitespace();
      const character = this.text[this.index];
      if (character === ',') {
        this.index += 1;
        this.skipWhitespace();
        if (this.text[this.index] === close) {
          this.index += 1;
          return items;
        }
        continue;
      }
      if (character === close) {
        this.index += 1;
        return items;
      }
      throw new Error(`expected ',' or '${close}' at position ${this.index}`);
    }
  }

  private parseParenthesized(): unknown {
    this.index += 1;
    this.skipWhitespace();
    if (this.text[this.index] === ')') {
      this.index += 1;
      return [];
    }
    const first = this.parseValue();
    this.skipWhitespace();
    if (this.text[this.index] === ',') {
      const items = [first];
      while (this.text[this.index] === ',') {
        this.index += 1;
        this.skipWhitespace();
        if (this.text[this.index] === ')') break;
        items.push(this.parseValue());
        this.skipWhitespace();
      }
      if (this.text[this.index] !== ')') throw new Error('unbalanced parenthesis');
      this.index += 1;
      return items;
    }
    if (this.text[this.index] !== ')') throw new Error('unbalanced parenthesis');
    this.index += 1;
    return first;
  }

  private parseBraces(): unknown {
    this.index += 1;
    this.skipWhitespace();
    if (this.text[this.index] === '}') {
      this.index += 1;
      return {};
    }
    const first = this.parseValue();
    this.skipWhitespace();
    if (this.text[this.index] === ':') {
      const result: Record<string, unknown> = {};
      let key: unknown = first;
      for (;;) {
        this.index += 1;
        const value = this.parseValue();
        result[String(key)] = value;
        this.skipWhitespace();
        if (this.text[this.index] === ',') {
          this.index += 1;
          this.skipWhitespace();
          if (this.text[this.index] === '}') {
            this.index += 1;
            return result;
          }
          key = this.parseValue();
          this.skipWhitespace();
          if (this.text[this.index] !== ':') throw new Error('expected a dict value');
          continue;
        }
        if (this.text[this.index] === '}') {
          this.index += 1;
          return result;
        }
        throw new Error(`expected ',' or '}' at position ${this.index}`);
      }
    }
    // A set literal: collect the remaining values.
    const values = new Set<unknown>([first]);
    while (this.text[this.index] === ',') {
      this.index += 1;
      this.skipWhitespace();
      if (this.text[this.index] === '}') break;
      values.add(this.parseValue());
      this.skipWhitespace();
    }
    if (this.text[this.index] !== '}') throw new Error('unbalanced brace');
    this.index += 1;
    return values;
  }

  private parseString(quote: string): string {
    this.index += 1;
    let result = '';
    while (this.index < this.text.length) {
      const character = this.text[this.index];
      this.index += 1;
      if (character === quote) return result;
      if (character === '\\') {
        const escaped = this.text[this.index];
        this.index += 1;
        if (escaped === undefined) throw new Error('unterminated string');
        const escapes: Record<string, string> = {
          n: '\n',
          t: '\t',
          r: '\r',
          '\\': '\\',
          "'": "'",
          '"': '"',
        };
        result += escapes[escaped] ?? escaped;
      } else {
        result += character;
      }
    }
    throw new Error('unterminated string');
  }

  private parseNumber(): number {
    const start = this.index;
    if (this.text[this.index] === '-' || this.text[this.index] === '+') this.index += 1;
    while (/[0-9]/.test(this.text[this.index] ?? '')) this.index += 1;
    if (this.text[this.index] === '.') {
      this.index += 1;
      while (/[0-9]/.test(this.text[this.index] ?? '')) this.index += 1;
    }
    if (/[eE]/.test(this.text[this.index] ?? '')) {
      this.index += 1;
      if (/[+-]/.test(this.text[this.index] ?? '')) this.index += 1;
      while (/[0-9]/.test(this.text[this.index] ?? '')) this.index += 1;
    }
    const value = Number(this.text.slice(start, this.index));
    if (Number.isNaN(value)) throw new Error('malformed number');
    return value;
  }

  private parseName(): unknown {
    const start = this.index;
    while (/[A-Za-z0-9_]/.test(this.text[this.index] ?? '')) this.index += 1;
    const name = this.text.slice(start, this.index);
    if (name === 'True') return true;
    if (name === 'False') return false;
    if (name === 'None') return null;
    throw new Error(`malformed node or string: ${name}`);
  }
}

export function parsePythonLiteral(text: string): unknown {
  return new LiteralParser(text).parse();
}

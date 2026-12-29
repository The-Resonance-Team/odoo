// A small ast.literal_eval for the values mass_mailing stores in text fields,
// plus the repr that Odoo's tokens hash.
// Source: CPython ast.literal_eval; used by
//   mailing.mailing._parse_mailing_domain      (mailing.py:1544-1550)
//   mailing.filter._check_mailing_domain       (mailing_filter.py:35-43)
//   mailing.mailing._generate_mailing_recipient_token (mailing.py:1552-1564)
// Only the shapes these call sites parse are supported: strings, numbers,
// booleans, None, lists and tuples. Anything else throws, like literal_eval.

export type PythonLiteral = string | number | boolean | null | PythonLiteral[];

export class PythonLiteralError extends Error {}

/** ast.literal_eval for one Python literal. Lists and tuples both become arrays. */
export function parsePythonLiteral(text: string): PythonLiteral {
  let index = 0;

  const skipSpaces = (): void => {
    while (index < text.length && /\s/.test(text[index])) {
      index += 1;
    }
  };

  const parseString = (): string => {
    const quote = text[index];
    index += 1;
    let parsed = '';
    while (index < text.length) {
      const char = text[index];
      index += 1;
      if (char === quote) {
        return parsed;
      }
      if (char !== '\\') {
        parsed += char;
        continue;
      }
      const escaped = text[index];
      index += 1;
      switch (escaped) {
        case 'n':
          parsed += '\n';
          break;
        case 't':
          parsed += '\t';
          break;
        case 'r':
          parsed += '\r';
          break;
        case '\\':
        case quote:
          parsed += escaped;
          break;
        default:
          parsed += escaped ?? '';
          break;
      }
    }
    throw new PythonLiteralError('unterminated string');
  };

  const parseSequence = (open: string, close: string): PythonLiteral[] => {
    index += 1; // opening bracket
    const items: PythonLiteral[] = [];
    skipSpaces();
    if (text[index] === close) {
      index += 1;
      return items;
    }
    while (index < text.length) {
      items.push(parseValue());
      skipSpaces();
      if (text[index] === ',') {
        index += 1;
        skipSpaces();
        if (text[index] === close) {
          index += 1;
          return items;
        }
        continue;
      }
      if (text[index] === close) {
        index += 1;
        return items;
      }
      throw new PythonLiteralError(`expected ',' or '${close}'`);
    }
    throw new PythonLiteralError(`unterminated '${open}'`);
  };

  const parseNumber = (): number => {
    const start = index;
    if (text[index] === '+' || text[index] === '-') {
      index += 1;
    }
    while (index < text.length && /[0-9]/.test(text[index])) {
      index += 1;
    }
    if (text[index] === '.') {
      index += 1;
      while (index < text.length && /[0-9]/.test(text[index])) {
        index += 1;
      }
    }
    if (text[index] === 'e' || text[index] === 'E') {
      index += 1;
      if (text[index] === '+' || text[index] === '-') {
        index += 1;
      }
      while (index < text.length && /[0-9]/.test(text[index])) {
        index += 1;
      }
    }
    const value = Number(text.slice(start, index));
    if (Number.isNaN(value)) {
      throw new PythonLiteralError('invalid number');
    }
    return value;
  };

  const parseValue = (): PythonLiteral => {
    skipSpaces();
    const char = text[index];
    if (char === '[') {
      return parseSequence('[', ']');
    }
    if (char === '(') {
      return parseSequence('(', ')');
    }
    if (char === "'" || char === '"') {
      return parseString();
    }
    if (char !== undefined && /[-+0-9]/.test(char)) {
      return parseNumber();
    }
    for (const [word, value] of [
      ['True', true],
      ['False', false],
      ['None', null],
    ] as const) {
      if (text.startsWith(word, index)) {
        index += word.length;
        return value;
      }
    }
    throw new PythonLiteralError(`unexpected token at ${index}`);
  };

  const result = parseValue();
  skipSpaces();
  if (index !== text.length) {
    throw new PythonLiteralError('trailing content');
  }
  return result;
}

/** Python repr of a literal: single quotes, True/False/None, list brackets. */
export function pythonRepr(value: PythonLiteral): string {
  if (value === null) {
    return 'None';
  }
  if (value === true) {
    return 'True';
  }
  if (value === false) {
    return 'False';
  }
  if (typeof value === 'string') {
    return pythonStringRepr(value);
  }
  if (typeof value === 'number') {
    return String(value);
  }
  return `[${value.map(pythonRepr).join(', ')}]`;
}

/** Python repr of a str: single quotes, backslash and quote escaped. */
export function pythonStringRepr(value: string): string {
  let escaped = '';
  for (const char of value) {
    if (char === '\\' || char === "'") {
      escaped += '\\' + char;
    } else if (char === '\n') {
      escaped += '\\n';
    } else if (char === '\t') {
      escaped += '\\t';
    } else if (char === '\r') {
      escaped += '\\r';
    } else {
      escaped += char;
    }
  }
  return `'${escaped}'`;
}

/** Python repr of a tuple, including the trailing comma of a 1-tuple. */
export function pythonTupleRepr(items: readonly PythonLiteral[]): string {
  const inner = items.map(pythonRepr).join(', ');
  return items.length === 1 ? `(${inner},)` : `(${inner})`;
}

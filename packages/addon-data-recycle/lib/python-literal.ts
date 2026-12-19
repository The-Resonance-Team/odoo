// ast.literal_eval for the domain shapes data_recycle parses: strings,
// numbers, booleans, None, lists and tuples.
// Source: CPython ast.literal_eval as called in
// odoo-old/addons/data_recycle/models/data_recycle_model.py:130.
// Throws on anything else (dicts, sets, names, calls), which callers treat
// like Odoo's (ValueError, SyntaxError).

export function parsePythonLiteral(text: string): unknown {
  let index = 0;
  const isDelimiter = (char: string): boolean => ',()[]{}'.includes(char);

  const skipSpaces = (): void => {
    while (index < text.length && /\s/.test(text[index] ?? '')) {
      index += 1;
    }
  };

  const parseString = (): string => {
    const quote = text[index] ?? '';
    index += 1;
    let parsed = '';
    while (index < text.length) {
      const char = text[index] ?? '';
      index += 1;
      if (char === quote) {
        return parsed;
      }
      if (char !== '\\') {
        parsed += char;
        continue;
      }
      const escaped = text[index] ?? '';
      index += 1;
      if (escaped === 'n') {
        parsed += '\n';
      } else if (escaped === 't') {
        parsed += '\t';
      } else if (escaped === 'r') {
        parsed += '\r';
      } else if (escaped === '\\' || escaped === quote) {
        parsed += escaped;
      } else {
        parsed += `\\${escaped}`;
      }
    }
    throw new Error('unterminated string');
  };

  const parseSequence = (close: string): unknown[] => {
    index += 1;
    const items: unknown[] = [];
    skipSpaces();
    if (text[index] === close) {
      index += 1;
      return items;
    }
    for (;;) {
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
      throw new Error('expected a separator');
    }
  };

  const parseValue = (): unknown => {
    skipSpaces();
    const char = text[index];
    if (char === '[') {
      return parseSequence(']');
    }
    if (char === '(') {
      return parseSequence(')');
    }
    if (char === '"' || char === "'") {
      return parseString();
    }
    const start = index;
    while (index < text.length && !isDelimiter(text[index] ?? '')) {
      index += 1;
    }
    const token = text.slice(start, index).trim();
    if (token === 'True') {
      return true;
    }
    if (token === 'False') {
      return false;
    }
    if (token === 'None') {
      return null;
    }
    const normalized = token.replaceAll('_', '');
    if (/^[+-]?\d+$/.test(normalized)) {
      return Number(normalized);
    }
    if (/^[+-]?(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?$/.test(normalized)) {
      return Number(normalized);
    }
    throw new Error(`invalid literal ${token}`);
  };

  const first = parseValue();
  skipSpaces();
  if (index === text.length) {
    return first;
  }
  if (text[index] !== ',') {
    throw new Error('trailing data');
  }
  const items = [first];
  while (text[index] === ',') {
    index += 1;
    skipSpaces();
    if (index === text.length) {
      break;
    }
    items.push(parseValue());
    skipSpaces();
  }
  if (index !== text.length) {
    throw new Error('trailing data');
  }
  return items;
}

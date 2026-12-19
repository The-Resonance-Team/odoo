// Python `str()` of the JSON-shaped values the board controller embeds in an
// action arch (odoo-old/addons/board/controllers/main.py:22-33, pinned Odoo
// 20 commit 67611077d3ee): str(context_to_save) and str(domain). Dict keys are
// strings, as they are for an RPC context.
//
// Numbers cannot distinguish a Python int from a float once JSON has turned
// both into a JavaScript number; String(value) prints 1.0 as "1" where Python
// prints "1.0" (see docs/diff/board.md).

import { BoardError } from './errors';

export function pythonRepr(value: unknown): string {
  if (value === null || value === undefined) {
    return 'None';
  }
  switch (typeof value) {
    case 'boolean':
      return value ? 'True' : 'False';
    case 'number':
      return String(value);
    case 'string':
      return pythonStringRepr(value);
    case 'object':
      return Array.isArray(value)
        ? `[${value.map(pythonRepr).join(', ')}]`
        : pythonDictRepr(value as Record<string, unknown>);
    default:
      throw new BoardError('invalid-arch', `cannot represent a ${typeof value} in a board arch`);
  }
}

function pythonDictRepr(value: Record<string, unknown>): string {
  const entries = Object.entries(value).map(
    ([key, entry]) => `${pythonStringRepr(key)}: ${pythonRepr(entry)}`,
  );
  return `{${entries.join(', ')}}`;
}

function pythonStringRepr(value: string): string {
  const quote = value.includes("'") && !value.includes('"') ? '"' : "'";
  let result = '';
  for (const char of value) {
    if (char === '\\') {
      result += '\\\\';
    } else if (char === quote) {
      result += `\\${quote}`;
    } else if (char === '\n') {
      result += '\\n';
    } else if (char === '\r') {
      result += '\\r';
    } else if (char === '\t') {
      result += '\\t';
    } else {
      const code = char.codePointAt(0) ?? 0;
      result += code < 32 || code === 127 ? `\\x${code.toString(16).padStart(2, '0')}` : char;
    }
  }
  return `${quote}${result}${quote}`;
}

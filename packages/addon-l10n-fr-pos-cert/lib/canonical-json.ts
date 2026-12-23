/**
 * Python `json.dumps(values, sort_keys=True, ensure_ascii=True, indent=None,
 * separators=(',', ':'))` for a mapping of strings
 * (models/pos.py:181-183). The hash covers exactly this serialization, so the
 * escaping has to be Python's, not `JSON.stringify`'s.
 */

const SHORT_ESCAPES: Readonly<Record<number, string>> = {
  0x08: '\\b',
  0x09: '\\t',
  0x0a: '\\n',
  0x0c: '\\f',
  0x0d: '\\r',
};

function hex4(code: number): string {
  return code.toString(16).padStart(4, '0');
}

/** CPython's ESCAPE_ASCII handling for one code point. */
function escapeCodePoint(code: number): string {
  if (code === 0x22) return '\\"';
  if (code === 0x5c) return '\\\\';
  const short = SHORT_ESCAPES[code];
  if (short) return short;
  // ESCAPE_ASCII matches everything outside space..'~' plus quote and backslash.
  if (code < 0x20 || code >= 0x7f) {
    if (code <= 0xffff) return `\\u${hex4(code)}`;
    const offset = code - 0x10000;
    return `\\u${hex4(0xd800 + (offset >> 10))}\\u${hex4(0xdc00 + (offset & 0x3ff))}`;
  }
  return String.fromCodePoint(code);
}

function escapeString(value: string): string {
  let escaped = '"';
  for (const character of value) escaped += escapeCodePoint(character.codePointAt(0) ?? 0);
  return `${escaped}"`;
}

/**
 * Canonical JSON of a string map: keys sorted (Python `sorted`, i.e. by code
 * point; the addon's keys are ASCII field names), no whitespace, ASCII-only
 * output with surrogate pairs for astral characters.
 */
export function canonicalJson(values: Readonly<Record<string, string>>): string {
  const entries = Object.keys(values)
    .sort()
    .map((key) => `${escapeString(key)}:${escapeString(values[key] ?? '')}`);
  return `{${entries.join(',')}}`;
}

// Python-compatible JSON serialization for the Iyzico HMAC signature.
//
// payment_provider.py signs json.dumps(payload) with Python's default
// separators (', ' and ': ') and ensure_ascii=True. JSON.stringify uses
// compact separators and leaves non-ASCII characters raw, so the signature
// would not match the one Iyzico computes over the same body. This module is
// private; it is exercised through calculateSignature.
//
// Numbers keep JavaScript formatting. Python repr differs for integral floats
// (100.0 vs 100) and some exponents (1e+20 vs 100000000000000000000); callers
// signing a payload with such values get a signature consistent with the JS
// body they send, not with a Python-formatted one.

/** json.dumps default separators: a comma and a space between items. */
const ITEM_SEPARATOR = ', ';

/** json.dumps default key separator: a colon and a space. */
const KEY_SEPARATOR = ': ';

const ESCAPES: Readonly<Record<string, string>> = Object.freeze({
  '"': '\\"',
  '\\': '\\\\',
  '\b': '\\b',
  '\f': '\\f',
  '\n': '\\n',
  '\r': '\\r',
  '\t': '\\t',
});

function quote(value: string): string {
  let out = '"';
  for (const char of value) {
    const escape = ESCAPES[char];
    if (escape !== undefined) {
      out += escape;
      continue;
    }
    const code = char.codePointAt(0) ?? 0;
    if (code < 0x20 || code > 0x7e) {
      // ensure_ascii=True: escape everything outside printable ASCII,
      // astral code points as their UTF-16 surrogate pair.
      if (code <= 0xffff) {
        out += `\\u${code.toString(16).padStart(4, '0')}`;
      } else {
        const adjusted = code - 0x10000;
        const high = 0xd800 + (adjusted >> 10);
        const low = 0xdc00 + (adjusted & 0x3ff);
        out += `\\u${high.toString(16).padStart(4, '0')}\\u${low.toString(16).padStart(4, '0')}`;
      }
    } else {
      out += char;
    }
  }
  return `${out}"`;
}

/**
 * Python json.dumps(value) with its default options: insertion order,
 * ', ' / ': ' separators, ensure_ascii and allow_nan. bigint stands for a
 * Python int that JavaScript numbers cannot hold exactly.
 */
export function pythonJsonDumps(value: unknown): string {
  if (value === null) {
    return 'null';
  }
  switch (typeof value) {
    case 'boolean':
      return value ? 'true' : 'false';
    case 'number':
      if (Number.isNaN(value)) {
        return 'NaN';
      }
      if (value === Infinity) {
        return 'Infinity';
      }
      if (value === -Infinity) {
        return '-Infinity';
      }
      return String(value);
    case 'bigint':
      return value.toString();
    case 'string':
      return quote(value);
    case 'object': {
      if (Array.isArray(value)) {
        return `[${value.map(pythonJsonDumps).join(ITEM_SEPARATOR)}]`;
      }
      const entries = Object.entries(value as Record<string, unknown>);
      return `{${entries
        .map(([key, item]) => `${quote(key)}${KEY_SEPARATOR}${pythonJsonDumps(item)}`)
        .join(ITEM_SEPARATOR)}}`;
    }
    default:
      throw new TypeError(`${typeof value} is not JSON serializable`);
  }
}

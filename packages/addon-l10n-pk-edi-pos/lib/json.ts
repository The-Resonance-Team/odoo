// Python's JSON encoding of the FBR payload.
// Source: odoo-old/addons/l10n_pk_edi_pos/models/pos_order.py:59-65 and
// 339-352, which store `json.dumps(payload, indent=4, default=str)`; the
// behavior is CPython 3.12's json/encoder.py (ensure_ascii, separators).

import type { PkFbrPayload } from './payload';
import { pyFloatRepr } from './py';

const INDENT = 4;

/**
 * `json.dumps(payload, indent=4, default=str)` for an FBR payload.
 *
 * A JS number does not say whether Python had an int or a float. The payload's
 * int fields are POSID, PaymentMode and InvoiceType (an Odoo Integer field or
 * int literals); every other number is a float. TotalQuantity is the int 0 only
 * when there are no items, since `sum()` starts from the int 0.
 */
export function pkPayloadJson(payload: PkFbrPayload): string {
  const intKeys = new Set(['POSID', 'PaymentMode', 'InvoiceType']);
  if (payload.Items.length === 0) intKeys.add('TotalQuantity');
  return encodeValue(payload, 0, intKeys);
}

function encodeValue(value: unknown, depth: number, intKeys: ReadonlySet<string>): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'string') return encodeString(value);
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') return pyFloatRepr(value);
  if (Array.isArray(value)) return encodeArray(value, depth, intKeys);
  if (typeof value === 'object')
    return encodeObject(value as Record<string, unknown>, depth, intKeys);
  // `default=str` of json.dumps.
  return encodeString(String(value));
}

function encodeArray(
  value: readonly unknown[],
  depth: number,
  intKeys: ReadonlySet<string>,
): string {
  if (value.length === 0) return '[]';
  const inner = ' '.repeat((depth + 1) * INDENT);
  const closing = ' '.repeat(depth * INDENT);
  const entries = value.map((entry) => `${inner}${encodeValue(entry, depth + 1, intKeys)}`);
  return `[\n${entries.join(',\n')}\n${closing}]`;
}

function encodeObject(
  value: Record<string, unknown>,
  depth: number,
  intKeys: ReadonlySet<string>,
): string {
  const entries = Object.entries(value);
  if (entries.length === 0) return '{}';
  const inner = ' '.repeat((depth + 1) * INDENT);
  const closing = ' '.repeat(depth * INDENT);
  const fields = entries.map(([key, entry]) => {
    const encoded =
      typeof entry === 'number' && intKeys.has(key)
        ? String(Math.trunc(entry))
        : encodeValue(entry, depth + 1, intKeys);
    return `${inner}${encodeString(key)}: ${encoded}`;
  });
  return `{\n${fields.join(',\n')}\n${closing}}`;
}

// json.encoder.py::py_encode_basestring_ascii: the ESCAPE regex plus
// ensure_ascii, so non-ASCII becomes \uXXXX (a non-BMP code point as its
// surrogate pair) and DEL stays as is.
function encodeString(value: string): string {
  let encoded = '"';
  for (const char of value) {
    const code = char.codePointAt(0)!;
    switch (char) {
      case '"':
        encoded += '\\"';
        break;
      case '\\':
        encoded += '\\\\';
        break;
      case '\n':
        encoded += '\\n';
        break;
      case '\r':
        encoded += '\\r';
        break;
      case '\t':
        encoded += '\\t';
        break;
      case '\b':
        encoded += '\\b';
        break;
      case '\f':
        encoded += '\\f';
        break;
      default:
        encoded += code < 0x20 || code >= 0x80 ? unicodeEscape(code) : char;
    }
  }
  return `${encoded}"`;
}

function unicodeEscape(code: number): string {
  const hex = (value: number): string => value.toString(16).padStart(4, '0');
  if (code <= 0xffff) return `\\u${hex(code)}`;
  const offset = code - 0x10000;
  return `\\u${hex(0xd800 + (offset >> 10))}\\u${hex(0xdc00 + (offset & 0x3ff))}`;
}

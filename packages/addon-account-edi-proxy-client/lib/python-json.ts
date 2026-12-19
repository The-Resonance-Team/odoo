// Python-compatible JSON serialization for proxy request signatures.
// Source: odoo-old/addons/account_edi_proxy_client/models/account_edi_proxy_auth.py:35-40
// signs json.dumps(value, sort_keys=True), so the exact CPython encoder
// defaults matter: separators (', ', ': '), ensure_ascii=True and
// allow_nan=True.

/** A JSON value as CPython's json.loads produces it. */
export type JsonValue =
  | null
  | boolean
  | number
  | string
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

/**
 * Python sorts strings by Unicode code point; JS sort compares UTF-16 code
 * units, which orders astral characters before U+E000..U+FFFF.
 */
export function compareCodePoints(left: string, right: string): number {
  const leftPoints = [...left];
  const rightPoints = [...right];
  const shared = Math.min(leftPoints.length, rightPoints.length);
  for (let index = 0; index < shared; index += 1) {
    const difference =
      (leftPoints[index].codePointAt(0) ?? 0) - (rightPoints[index].codePointAt(0) ?? 0);
    if (difference !== 0) return difference;
  }
  return leftPoints.length - rightPoints.length;
}

// Python repr(float): shortest round-trip digits, fixed when the decimal
// exponent is -4..15, scientific otherwise with a signed two-digit exponent.
function pythonFloatRepr(value: number): string {
  if (Number.isNaN(value)) return 'nan';
  if (value === Number.POSITIVE_INFINITY) return 'inf';
  if (value === Number.NEGATIVE_INFINITY) return '-inf';
  if (value === 0) return Object.is(value, -0) ? '-0.0' : '0.0';

  const sign = value < 0 ? '-' : '';
  const [mantissa, exponentPart] = Math.abs(value).toExponential().split('e');
  const digits = mantissa.replace('.', '');
  const exponent = Number(exponentPart);

  if (exponent >= -4 && exponent < 16) {
    const point = exponent + 1;
    if (point <= 0) return sign + '0.' + '0'.repeat(-point) + digits;
    if (point >= digits.length) return sign + digits + '0'.repeat(point - digits.length) + '.0';
    return sign + digits.slice(0, point) + '.' + digits.slice(point);
  }
  const head = digits.length > 1 ? digits[0] + '.' + digits.slice(1) : digits;
  const exponentSign = exponent < 0 ? '-' : '+';
  return sign + head + 'e' + exponentSign + String(Math.abs(exponent)).padStart(2, '0');
}

// json.dumps number: Python keeps ints exact, prints floats with repr and
// writes NaN/Infinity (allow_nan=True). A JS number does not remember whether
// it came from a JSON int or a JSON float; integral safe values are ints.
function pythonJsonNumber(value: number): string {
  if (Number.isNaN(value)) return 'NaN';
  if (value === Number.POSITIVE_INFINITY) return 'Infinity';
  if (value === Number.NEGATIVE_INFINITY) return '-Infinity';
  if (Number.isInteger(value) && Math.abs(value) <= Number.MAX_SAFE_INTEGER) {
    return String(value);
  }
  return pythonFloatRepr(value);
}

// ensure_ascii=True escapes every code point outside ' '..'~' as \uXXXX,
// with surrogate pairs for astral characters.
function pythonJsonString(value: string): string {
  let out = '"';
  for (const character of value) {
    const code = character.codePointAt(0) ?? 0;
    switch (character) {
      case '"':
        out += '\\"';
        break;
      case '\\':
        out += '\\\\';
        break;
      case '\b':
        out += '\\b';
        break;
      case '\f':
        out += '\\f';
        break;
      case '\n':
        out += '\\n';
        break;
      case '\r':
        out += '\\r';
        break;
      case '\t':
        out += '\\t';
        break;
      default:
        if (code >= 0x20 && code <= 0x7e) {
          out += character;
        } else if (code <= 0xffff) {
          out += '\\u' + code.toString(16).padStart(4, '0');
        } else {
          const astral = code - 0x10000;
          const high = 0xd800 + (astral >> 10);
          const low = 0xdc00 + (astral & 0x3ff);
          out += '\\u' + high.toString(16).padStart(4, '0');
          out += '\\u' + low.toString(16).padStart(4, '0');
        }
    }
  }
  return out + '"';
}

/**
 * CPython json.dumps with ensure_ascii and allow_nan defaults; sort_keys is
 * the caller's option (account_edi_proxy_auth.py:39-40 sorts both the query
 * and the body).
 */
function isJsonObject(value: JsonValue): value is { readonly [key: string]: JsonValue } {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function pythonJsonObject(value: { readonly [key: string]: JsonValue }, sortKeys: boolean): string {
  const keys = Object.keys(value);
  if (sortKeys) keys.sort(compareCodePoints);
  const entries = keys.map(
    (key) => pythonJsonString(key) + ': ' + pythonJsonDumps(value[key], sortKeys),
  );
  return '{' + entries.join(', ') + '}';
}

export function pythonJsonDumps(value: JsonValue, sortKeys = false): string {
  if (value === null) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') return pythonJsonNumber(value);
  if (typeof value === 'string') return pythonJsonString(value);
  if (Array.isArray(value)) {
    return '[' + value.map((item) => pythonJsonDumps(item, sortKeys)).join(', ') + ']';
  }
  if (isJsonObject(value)) return pythonJsonObject(value, sortKeys);
  throw new TypeError('Object of type ' + typeof value + ' is not JSON serializable');
}

// Private Python-semantics helpers used by the ported signing and parsing
// code. They are implementation, not entry points (packages/README.md).

/**
 * Python `str(value)` as interpolated by the signature f-string.
 * Falsy values (None, False, 0, 0.0, '') all render as '' because the source
 * writes `{v or ''}` (payment_provider.py:94).
 */
export function formatPythonValue(value: unknown): string {
  if (!value) {
    return '';
  }
  if (value === true) {
    return 'True';
  }
  if (typeof value === 'number') {
    return formatPythonFloat(value);
  }
  return String(value);
}

/** Python `repr(float)`, for the payment amounts interpolated in a signature. */
export function formatPythonFloat(value: number): string {
  if (Number.isNaN(value)) {
    return 'nan';
  }
  if (value === Number.POSITIVE_INFINITY) {
    return 'inf';
  }
  if (value === Number.NEGATIVE_INFINITY) {
    return '-inf';
  }
  const text = String(value);
  if (text.includes('e') || text.includes('E')) {
    return text;
  }
  return text.includes('.') ? text : `${text}.0`;
}

/** Python `int(value)` for the status codes Buckaroo sends as strings. */
export function pythonInt(value: unknown): number {
  if (typeof value === 'number') {
    if (!Number.isInteger(value)) {
      throw new Error(`invalid literal for int(): ${value}`);
    }
    return value;
  }
  const text = String(value).trim();
  if (!/^[+-]?\d+$/.test(text)) {
    throw new Error(`invalid literal for int() with base 10: '${text}'`);
  }
  return Number.parseInt(text, 10);
}

/** Python `float(value)` for the amount Buckaroo sends as a string. */
export function pythonFloat(value: unknown): number {
  if (typeof value === 'number') {
    return value;
  }
  if (value === null || value === undefined) {
    throw new TypeError('float() argument must be a string or a real number, not NoneType');
  }
  const text = String(value).trim();
  const lower = text.toLowerCase();
  if (['inf', '+inf', 'infinity', '+infinity'].includes(lower)) {
    return Number.POSITIVE_INFINITY;
  }
  if (['-inf', '-infinity'].includes(lower)) {
    return Number.NEGATIVE_INFINITY;
  }
  if (['nan', '+nan', '-nan'].includes(lower)) {
    return Number.NaN;
  }
  if (text === '') {
    throw new Error("could not convert string to float: ''");
  }
  const parsed = Number(text);
  if (Number.isNaN(parsed)) {
    throw new Error(`could not convert string to float: '${text}'`);
  }
  return parsed;
}

/**
 * Python `urllib.parse.unquote_plus`: '+' becomes a space, then every run of
 * percent escapes is UTF-8 decoded with replacement of invalid bytes.
 */
export function unquotePlus(value: string): string {
  const source = value.replace(/\+/g, ' ');
  return source.replace(/(?:%[0-9a-fA-F]{2})+/g, (escaped) => {
    const bytes = new Uint8Array(escaped.length / 3);
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Number.parseInt(escaped.slice(index * 3 + 1, index * 3 + 3), 16);
    }
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  });
}

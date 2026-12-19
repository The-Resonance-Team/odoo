// Python value formatting needed by the ported helpers.
// The port keeps Odoo's string contracts where they are observable (access
// tokens are built from `"|".join(str(val) ...)` and HMAC input uses the
// repr of a tuple), so these small helpers mirror Python instead of JS.

/** A value Odoo would format with `str()`. */
export type PythonScalar = string | number | bigint | boolean | null | undefined;

/**
 * Python `str()` for the scalar types used by payment values.
 *
 * `None` -> "None", booleans -> "True"/"False", everything else -> its
 * string. JS has a single number type, so a whole float (Python "1.0")
 * formats as "1"; pass the preformatted string when that distinction
 * matters.
 */
export function pythonStr(value: PythonScalar): string {
  if (value === null || value === undefined) return 'None';
  if (typeof value === 'boolean') return value ? 'True' : 'False';
  return String(value);
}

/**
 * Python `repr()` of a string, choosing single quotes unless the value
 * contains a single quote and no double quote, and escaping backslashes,
 * the quote, newlines, tabs and control characters. Printable non-ASCII is
 * kept, as in Python 3.
 */
export function pythonStringRepr(value: string): string {
  const quote = value.includes("'") && !value.includes('"') ? '"' : "'";
  let repr = quote;
  for (const char of value) {
    if (char === '\\') repr += '\\\\';
    else if (char === quote) repr += `\\${quote}`;
    else if (char === '\n') repr += '\\n';
    else if (char === '\r') repr += '\\r';
    else if (char === '\t') repr += '\\t';
    else {
      const code = char.codePointAt(0) ?? 0;
      if (code < 0x20 || code === 0x7f) {
        repr += `\\x${code.toString(16).padStart(2, '0')}`;
      } else {
        repr += char;
      }
    }
  }
  return repr + quote;
}

/** Python `repr()` of a tuple of strings. */
export function pythonTupleRepr(...items: readonly string[]): string {
  const body = items.map(pythonStringRepr).join(', ');
  return items.length === 1 ? `(${body},)` : `(${body})`;
}

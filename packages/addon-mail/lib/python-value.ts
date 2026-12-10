// Python value semantics shared by the mail template ports: truthiness and
// str() of the plain values a rendered Odoo field can hold.
// Source: CPython object truthiness and str/repr rules, applied to strings,
// numbers, booleans, None, lists and dicts.
// Odoo recordsets are not modeled: callers pass the values they read, and a
// relational value a template prints must be supplied as text.

/**
 * Python truthiness. NaN is truthy, unlike in JavaScript; a plain object stands
 * for a record (or a non-empty dict) and is truthy.
 */
export function isPyTruthy(value: unknown): boolean {
  if (value === null || value === undefined || value === false) {
    return false;
  }
  if (value === true) {
    return true;
  }
  if (typeof value === 'number') {
    return value !== 0;
  }
  if (typeof value === 'bigint') {
    return value !== 0n;
  }
  if (typeof value === 'string') {
    return value.length > 0;
  }
  if (Array.isArray(value)) {
    return value.length > 0;
  }
  if (value instanceof Map || value instanceof Set) {
    return value.size > 0;
  }
  return true;
}

/**
 * Python `str(value)` for the supported shapes. A JavaScript number does not
 * distinguish int from float, so 5 prints as '5' where Python could print
 * '5.0'; nan, inf and -inf match.
 */
export function pythonStr(value: unknown): string {
  if (value === null || value === undefined) {
    return 'None';
  }
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'boolean') {
    return value ? 'True' : 'False';
  }
  if (typeof value === 'bigint') {
    return value.toString();
  }
  if (typeof value === 'number') {
    return pythonNumberStr(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(pythonRepr).join(', ')}]`;
  }
  if (typeof value === 'object') {
    return pythonDictStr(value as Record<string, unknown>);
  }
  return String(value);
}

function pythonNumberStr(value: number): string {
  if (Number.isNaN(value)) {
    return 'nan';
  }
  if (value === Infinity) {
    return 'inf';
  }
  if (value === -Infinity) {
    return '-inf';
  }
  return String(value);
}

/** Python repr of a container element: strings are quoted, containers recurse. */
function pythonRepr(value: unknown): string {
  if (typeof value === 'string') {
    return quotePyString(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(pythonRepr).join(', ')}]`;
  }
  return pythonStr(value);
}

function quotePyString(text: string): string {
  const quote = text.includes("'") && !text.includes('"') ? '"' : "'";
  let quoted = quote;
  for (const char of text) {
    if (char === '\\') {
      quoted += '\\\\';
    } else if (char === quote) {
      quoted += `\\${quote}`;
    } else if (char === '\n') {
      quoted += '\\n';
    } else if (char === '\r') {
      quoted += '\\r';
    } else if (char === '\t') {
      quoted += '\\t';
    } else {
      quoted += char;
    }
  }
  return quoted + quote;
}

function pythonDictStr(value: Record<string, unknown>): string {
  const entries = Object.entries(value).map(
    ([key, entry]) => `${quotePyString(key)}: ${pythonRepr(entry)}`,
  );
  return `{${entries.join(', ')}}`;
}

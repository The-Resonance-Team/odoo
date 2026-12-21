// Python value semantics used by the ported website_form code.
// Odoo is Python: truthiness, str() and repr() decide form signatures, the
// custom-field text and the metadata text. These helpers reproduce the cases
// the addon uses, including None/True/False spelling.
// Source: odoo-old/addons/website/models/website_form.py:18-23 and
// odoo-old/odoo/tools/misc.py:1797-1825 (the hmac message is repr(tuple)).

/** Python truthiness for the JSON-like values a submitted form can carry. */
export function isPythonTruthy(value: unknown): boolean {
  if (value === null || value === undefined) {
    return false;
  }
  if (typeof value === 'string') {
    return value.length > 0;
  }
  if (typeof value === 'number') {
    return value !== 0;
  }
  if (typeof value === 'boolean') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.length > 0;
  }
  if (typeof value === 'object') {
    return Object.keys(value).length > 0;
  }
  return true;
}

/** Python str(value) for the scalar and sequence values the addon formats. */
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
  if (typeof value === 'number') {
    // JavaScript cannot distinguish 1 from Python's 1.0; form values arrive as
    // strings, so the difference is documented instead of guessed.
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
  return pythonRepr(value);
}

/** Python repr(value) for strings, numbers, booleans, None and sequences. */
export function pythonRepr(value: unknown): string {
  if (value === null || value === undefined) {
    return 'None';
  }
  if (typeof value === 'string') {
    return pythonStringRepr(value);
  }
  if (typeof value === 'boolean') {
    return value ? 'True' : 'False';
  }
  if (typeof value === 'number') {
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
  if (Array.isArray(value)) {
    return '[' + value.map(pythonRepr).join(', ') + ']';
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value).map(
      ([key, item]) => pythonRepr(key) + ': ' + pythonRepr(item),
    );
    return '{' + entries.join(', ') + '}';
  }
  return pythonStr(value);
}

/** Python repr of a tuple, including the one-element trailing comma. */
export function pythonTupleRepr(items: readonly unknown[]): string {
  const body = items.map(pythonRepr).join(', ');
  return '(' + body + (items.length === 1 ? ',' : '') + ')';
}

function pythonStringRepr(value: string): string {
  // Python picks single quotes unless the string contains a single quote and
  // no double quote, in which case it uses double quotes.
  const quote = value.includes("'") && !value.includes('"') ? '"' : "'";
  let out = quote;
  for (const character of value) {
    const code = character.codePointAt(0) ?? 0;
    if (character === '\\') {
      out += '\\\\';
    } else if (character === quote) {
      out += '\\' + quote;
    } else if (character === '\n') {
      out += '\\n';
    } else if (character === '\r') {
      out += '\\r';
    } else if (character === '\t') {
      out += '\\t';
    } else if (code < 0x20 || code === 0x7f) {
      out += '\\x' + code.toString(16).padStart(2, '0');
    } else {
      out += character;
    }
  }
  return out + quote;
}

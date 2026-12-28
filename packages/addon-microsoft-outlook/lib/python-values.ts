// Python literal formatting reproduced by the microsoft_outlook OAuth helpers.
// Sources: microsoft_outlook_mixin.py:70-75 (json.dumps of the OAuth state) and
// :267-274 (odoo.tools.misc.hmac builds repr((scope, message))).

/** A scalar Odoo passes through url_encode, json.dumps or repr. */
export type PythonScalar = string | number | boolean | null | undefined;

/** Python str() for scalars; null and undefined both mean None. */
export function pythonStr(value: PythonScalar): string {
  if (value === null || value === undefined) return 'None';
  if (value === true) return 'True';
  if (value === false) return 'False';
  return String(value);
}

/** Python json.dumps(value, ensure_ascii=True) escaping of one string. */
function ensureAscii(text: string): string {
  let out = '';
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    if (code < 0x80) {
      out += char;
    } else if (code <= 0xffff) {
      out += `\\u${code.toString(16).padStart(4, '0')}`;
    } else {
      const offset = code - 0x10000;
      const high = 0xd800 + (offset >> 10);
      const low = 0xdc00 + (offset & 0x3ff);
      out += `\\u${high.toString(16).padStart(4, '0')}\\u${low.toString(16).padStart(4, '0')}`;
    }
  }
  return out;
}

/** Python json.dumps of one string (double quotes, ensure_ascii). */
export function pythonJsonString(value: string): string {
  return ensureAscii(JSON.stringify(value));
}

export type PythonJsonValue =
  | PythonScalar
  | readonly PythonJsonValue[]
  | { readonly [key: string]: PythonJsonValue };

/** Python json.dumps defaults: ", " and ": " separators, insertion order, ensure_ascii. */
export function pythonJsonDumps(value: PythonJsonValue): string {
  if (value === null || value === undefined) return 'null';
  if (value === true) return 'true';
  if (value === false) return 'false';
  if (typeof value === 'string') return pythonJsonString(value);
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value)) return `[${value.map(pythonJsonDumps).join(', ')}]`;
  const entries = Object.entries(value as { readonly [key: string]: PythonJsonValue });
  return `{${entries
    .map(([key, item]) => `${pythonJsonString(key)}: ${pythonJsonDumps(item)}`)
    .join(', ')}}`;
}

/** A value Python repr() can show: scalars and tuples (arrays). */
export type PythonReprValue = string | number | boolean | null | readonly PythonReprValue[];

/** Python repr() of one string: preferred quote, escapes, printable Unicode kept. */
export function pythonReprString(value: string): string {
  const quote = value.includes("'") && !value.includes('"') ? '"' : "'";
  let out = quote;
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    if (char === '\\') out += '\\\\';
    else if (char === quote) out += `\\${quote}`;
    else if (char === '\n') out += '\\n';
    else if (char === '\r') out += '\\r';
    else if (char === '\t') out += '\\t';
    else if (code < 0x20 || code === 0x7f) out += `\\x${code.toString(16).padStart(2, '0')}`;
    else out += char;
  }
  return out + quote;
}

/** Python repr() of a tuple, including the one-element trailing comma. */
export function pythonTuple(values: readonly PythonReprValue[]): string {
  if (values.length === 0) return '()';
  const items = values.map(pythonRepr);
  return values.length === 1 ? `(${items[0]},)` : `(${items.join(', ')})`;
}

/** Python repr() for the scalar and tuple values the Outlook CSRF message uses. */
export function pythonRepr(value: PythonReprValue): string {
  if (value === null) return 'None';
  if (value === true) return 'True';
  if (value === false) return 'False';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') return pythonReprString(value);
  return pythonTuple(value);
}

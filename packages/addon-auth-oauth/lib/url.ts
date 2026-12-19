// Werkzeug URL encoding used by the OAuth login link and the state payload.
// Odoo: odoo-old/addons/auth_oauth/controllers/main.py
//   list_providers :30-47  (werkzeug.urls.url_encode)
//   get_state      :49-61  (werkzeug.urls.url_quote_plus)
//   signin         :123-132 (werkzeug.urls.url_unquote_plus)

const ALWAYS_SAFE = /^[A-Za-z0-9_.~-]$/;

/**
 * `werkzeug.urls.url_quote_plus`: UTF-8 percent-encoding that keeps Python's
 * always-safe characters (`A-Z a-z 0-9 _ . - ~`) and turns a space into `+`.
 *
 * Odoo: addons/auth_oauth/controllers/main.py:49-61,123-132.
 */
export function urlQuotePlus(value: string): string {
  let encoded = '';
  for (const byte of new TextEncoder().encode(value)) {
    if (byte === 0x20) {
      encoded += '+';
    } else if (byte < 0x80 && ALWAYS_SAFE.test(String.fromCharCode(byte))) {
      encoded += String.fromCharCode(byte);
    } else {
      encoded += `%${byte.toString(16).toUpperCase().padStart(2, '0')}`;
    }
  }
  return encoded;
}

/**
 * `werkzeug.urls.url_unquote_plus`: `+` becomes a space and each valid `%XX`
 * run is decoded as UTF-8 with replacement on invalid bytes, like Python's
 * `urllib.parse.unquote`.
 *
 * Odoo: addons/auth_oauth/controllers/main.py:123-132.
 */
export function urlUnquotePlus(value: string): string {
  const input = value.replace(/\+/g, ' ');
  const decoder = new TextDecoder('utf-8', { fatal: false });
  let decoded = '';
  let pending: number[] = [];
  const flush = () => {
    if (pending.length > 0) {
      decoded += decoder.decode(new Uint8Array(pending));
      pending = [];
    }
  };
  for (let index = 0; index < input.length; index += 1) {
    const hex = input.slice(index + 1, index + 3);
    if (input[index] === '%' && /^[0-9A-Fa-f]{2}$/.test(hex)) {
      pending.push(Number.parseInt(hex, 16));
      index += 2;
    } else {
      flush();
      decoded += input[index];
    }
  }
  flush();
  return decoded;
}

/**
 * `werkzeug.urls.url_encode` for a mapping: insertion order, `key=value`
 * pairs joined by `&`, and a `null`/`undefined` value emits the bare key
 * like Python's `None`.
 *
 * Odoo: addons/auth_oauth/controllers/main.py:38-46.
 */
export function urlEncode(params: Record<string, string | null | undefined>): string {
  return Object.entries(params)
    .map(([key, value]) =>
      value === null || value === undefined
        ? urlQuotePlus(key)
        : `${urlQuotePlus(key)}=${urlQuotePlus(value)}`,
    )
    .join('&');
}

function escapeJsonString(value: string): string {
  let escaped = '"';
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    if (char === '"') {
      escaped += '\\"';
    } else if (char === '\\') {
      escaped += '\\\\';
    } else if (char === '\b') {
      escaped += '\\b';
    } else if (char === '\f') {
      escaped += '\\f';
    } else if (char === '\n') {
      escaped += '\\n';
    } else if (char === '\r') {
      escaped += '\\r';
    } else if (char === '\t') {
      escaped += '\\t';
    } else if (code < 0x20) {
      escaped += `\\u${code.toString(16).padStart(4, '0')}`;
    } else if (code < 0x7f) {
      escaped += char;
    } else if (code <= 0xffff) {
      escaped += `\\u${code.toString(16).padStart(4, '0')}`;
    } else {
      const supplementary = code - 0x10000;
      const high = 0xd800 + (supplementary >> 10);
      const low = 0xdc00 + (supplementary & 0x3ff);
      escaped += `\\u${high.toString(16).padStart(4, '0')}\\u${low.toString(16).padStart(4, '0')}`;
    }
  }
  return `${escaped}"`;
}

/**
 * Python's `json.dumps` defaults for the JSON-compatible values a state
 * payload holds: `, ` and `: ` separators, insertion-order keys and
 * non-ASCII escaped as `\uXXXX` (a surrogate pair above the BMP).
 *
 * Odoo: addons/auth_oauth/controllers/main.py:43,188.
 */
export function pythonJsonDumps(value: unknown): string {
  if (value === null || value === undefined) {
    return 'null';
  }
  if (typeof value === 'string') {
    return escapeJsonString(value);
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(pythonJsonDumps).join(', ')}]`;
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value).filter(([, entry]) => entry !== undefined);
    return `{${entries
      .map(([key, entry]) => `${escapeJsonString(key)}: ${pythonJsonDumps(entry)}`)
      .join(', ')}}`;
  }
  throw new TypeError(`Cannot serialize ${typeof value} as JSON`);
}

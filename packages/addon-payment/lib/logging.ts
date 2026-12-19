// Sensitive-data masking for payment logs.
// Source: Odoo 20 addons/payment/logging.py:7-91
// (`SensitiveDataFilter`).

/**
 * Mask values of sensitive keys in a string of JSON-like text.
 *
 * Odoo `SensitiveDataFilter._mask_string` (logging.py:60-77): for every
 * sensitive key, a double- or single-quoted key followed by a colon and a
 * quoted value is replaced with the same key and quotes around
 * `[REDACTED]`. Keys are used as-is in the pattern, like Odoo does.
 */
export function maskSensitiveString(text: string, sensitiveKeys: Iterable<string>): string {
  let masked = text;
  for (const key of sensitiveKeys) {
    const pattern = new RegExp(`(['"]${key}['"])\\s*:\\s*(['"])([^'"]+)\\2`, 'g');
    masked = masked.replace(
      pattern,
      (_match, keyMatch: string, quote: string) => `${keyMatch}: ${quote}[REDACTED]${quote}`,
    );
  }
  return masked;
}

/**
 * Recursively mask sensitive data.
 *
 * Odoo `SensitiveDataFilter._mask` (logging.py:42-58): object entries whose
 * key is sensitive become `[REDACTED]`, other entries are masked
 * recursively; arrays and sets keep their type; strings are masked with
 * `maskSensitiveString`; anything else is returned unchanged.
 */
export function maskSensitiveData(data: unknown, sensitiveKeys: ReadonlySet<string>): unknown {
  if (Array.isArray(data)) {
    return data.map((value) => maskSensitiveData(value, sensitiveKeys));
  }
  if (data instanceof Set) {
    return new Set([...data].map((value) => maskSensitiveData(value, sensitiveKeys)));
  }
  if (data !== null && typeof data === 'object') {
    // Only plain objects are Odoo dicts; other objects (Date, Map, ...) are
    // returned unchanged like Python values that are not dict/list/tuple/set/str.
    const prototype = Object.getPrototypeOf(data);
    if (prototype === Object.prototype || prototype === null) {
      const masked: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
        masked[key] = sensitiveKeys.has(key)
          ? '[REDACTED]'
          : maskSensitiveData(value, sensitiveKeys);
      }
      return masked;
    }
  }
  if (typeof data === 'string') return maskSensitiveString(data, sensitiveKeys);
  return data;
}

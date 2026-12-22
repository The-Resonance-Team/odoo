// Port of the ETA canonical serialization and document UUID.
//
// Source: odoo-old/addons/l10n_eg_edi_eta/tools/eta_serialize.py:5-22.

import { createHash } from 'node:crypto';

/**
 * Python's `str()` for the JSON scalars an ETA payload can hold. Integral
 * numbers print as floats (`1` -> `"1.0"`) because JS cannot tell an int from
 * an integral float; Python would print an int without the decimal part.
 * Exponent formatting and container reprs differ from Python and are
 * recorded as gaps in docs/diff/l10n-eg-edi-eta.md.
 */
function pyStr(value: unknown): string {
  if (value === null) return 'None';
  if (typeof value === 'string') return value;
  if (typeof value === 'boolean') return value ? 'True' : 'False';
  if (typeof value === 'number') {
    if (Number.isNaN(value)) return 'nan';
    if (value === Infinity) return 'inf';
    if (value === -Infinity) return '-inf';
    return Number.isInteger(value) ? `${value}.0` : String(value);
  }
  throw new Error(
    `ETA serialization does not support a ${Array.isArray(value) ? 'list' : typeof value} value`,
  );
}

/**
 * `serialize_eta_document` (eta_serialize.py:5-18): key names uppercased and
 * emitted before their value, list values repeating their key for each
 * element, non-dict leaves JSON-encoded from `str(value)`.
 */
export function serializeEtaDocument(payload: unknown): string {
  if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
    return JSON.stringify(pyStr(payload));
  }
  const canonical: string[] = [];
  for (const [key, value] of Object.entries(payload as Record<string, unknown>)) {
    const encodedKey = JSON.stringify(key).toUpperCase();
    if (Array.isArray(value)) {
      canonical.push(encodedKey);
      for (const element of value) {
        canonical.push(encodedKey);
        canonical.push(serializeEtaDocument(element));
      }
    } else {
      canonical.push(encodedKey);
      canonical.push(serializeEtaDocument(value));
    }
  }
  return canonical.join('');
}

/** `compute_eta_uuid` (eta_serialize.py:21-22): SHA-256 of the canonical form, hex. */
export function computeEtaUuid(payload: unknown): string {
  return createHash('sha256').update(serializeEtaDocument(payload), 'utf8').digest('hex');
}

// Pure port of the website form signature decisions.
// Source: odoo-old/addons/website/models/website_form.py:18-29
// (_get_website_form_signature, _get_website_form_signature_fields) and
// odoo-old/odoo/tools/misc.py:1797-1825 (hmac). The database.secret lookup,
// the request and the AccessDenied response stay in the caller.

import { createHmac } from 'node:crypto';

import { isPythonTruthy, pythonRepr, pythonStr } from './python-values';

/** Odoo's hmac scope for website forms (website_form.py:23). */
export const WEBSITE_FORM_SIGNATURE_SCOPE = 'website_form_signature';

/** Signed fields per model (website_form.py:26-29); every other model signs none. */
export const WEBSITE_FORM_SIGNATURE_FIELDS: Readonly<Record<string, readonly string[]>> = {
  'mail.mail': ['email_to', 'email_cc', 'email_bcc'],
};

/** _get_website_form_signature_fields (website_form.py:26-29). */
export function getWebsiteFormSignatureFields(modelName: string): readonly string[] {
  return WEBSITE_FORM_SIGNATURE_FIELDS[modelName] ?? [];
}

/**
 * The message the signature authenticates: str((model_name, field_values))
 * with field_values = ((name, str(value)), ...) sorted by name and keeping only
 * truthy values (website_form.py:18-23). Returns null when nothing is signed.
 */
export function buildWebsiteFormSignaturePayload(
  modelName: string,
  values: Readonly<Record<string, unknown>>,
): string | null {
  const signedFields = [...getWebsiteFormSignatureFields(modelName)].sort();
  const fieldValues = signedFields
    .filter((name) => isPythonTruthy(values[name]))
    .map((name) => [name, pythonStr(values[name])] as const);
  if (fieldValues.length === 0) {
    return null;
  }
  const fieldTuple =
    '(' +
    fieldValues
      .map(([name, value]) => '(' + pythonRepr(name) + ', ' + pythonRepr(value) + ')')
      .join(', ') +
    (fieldValues.length === 1 ? ',' : '') +
    ')';
  return '(' + pythonRepr(modelName) + ', ' + fieldTuple + ')';
}

/**
 * odoo.tools.misc.hmac (misc.py:1797-1825): HMAC-SHA256 of
 * repr((scope, payload)) keyed by the database secret. The caller supplies the
 * secret and the payload built above.
 */
export function signWebsiteFormPayload(
  secret: string | Uint8Array,
  payload: string,
  scope: string = WEBSITE_FORM_SIGNATURE_SCOPE,
): string {
  if (!scope) {
    throw new Error('Non-empty scope required');
  }
  const secretBytes = typeof secret === 'string' ? new TextEncoder().encode(secret) : secret;
  if (secretBytes.length === 0) {
    throw new Error('Non-empty secret required');
  }
  const message = '(' + pythonRepr(scope) + ', ' + pythonRepr(payload) + ')';
  return createHmac('sha256', secretBytes).update(message, 'utf8').digest('hex');
}

/** odoo.tools.misc.consteq (misc.py:1641): constant-time string comparison. */
export function consteq(left: string, right: string): boolean {
  const leftBytes = new TextEncoder().encode(left);
  const rightBytes = new TextEncoder().encode(right);
  if (leftBytes.length !== rightBytes.length) {
    return false;
  }
  let difference = 0;
  for (let index = 0; index < leftBytes.length; index += 1) {
    difference |= leftBytes[index] ^ rightBytes[index];
  }
  return difference === 0;
}

/**
 * The signature check of _handle_website_form (controllers/form.py:61-64):
 * an absent expected signature accepts anything; otherwise the submitted value
 * must match in constant time.
 */
export function isWebsiteFormSignatureValid(
  received: string | null | undefined,
  expected: string | null,
): boolean {
  return expected === null || consteq(received ?? '', expected);
}

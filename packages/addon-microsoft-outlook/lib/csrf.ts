// Outlook OAuth CSRF token, a pure HMAC over Odoo's repr((scope, message)).
// Source: odoo-old/addons/microsoft_outlook/models/microsoft_outlook_mixin.py:260-274
// and odoo-old/odoo/tools/misc.py:1797-1824 (the caller supplies the secret).

import { createHmac } from 'node:crypto';

import { OUTLOOK_CSRF_SCOPE } from './constants';
import { pythonTuple } from './python-values';

/**
 * The exact message `tools.misc.hmac` signs (microsoft_outlook_mixin.py:267-274):
 * repr(('microsoft_outlook_oauth', ('<model>', <id>))).
 */
export function buildOutlookCsrfMessage(model: string, id: number): string {
  return pythonTuple([OUTLOOK_CSRF_SCOPE, [model, id]]);
}

/**
 * _get_outlook_csrf_token (microsoft_outlook_mixin.py:260-274): HMAC-SHA256
 * hex of the CSRF message, keyed by the database secret. The
 * ir.config_parameter read and the `env(su=True)` escalation are the caller's;
 * an empty secret raises like odoo/tools/misc.py:1816-1818.
 */
export function computeOutlookCsrfToken(
  secret: string | Uint8Array,
  model: string,
  id: number,
): string {
  const key = typeof secret === 'string' ? new TextEncoder().encode(secret) : secret;
  if (!key.length) throw new Error('Non-empty secret required');
  return createHmac('sha256', key).update(buildOutlookCsrfMessage(model, id)).digest('hex');
}

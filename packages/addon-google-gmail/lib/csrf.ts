// Gmail OAuth CSRF token, a pure HMAC over Odoo's repr((scope, message)).
// Source: odoo-old/addons/google_gmail/models/google_gmail_mixin.py:265-276
// and odoo-old/odoo/tools/misc.py:1797-1824 (the caller supplies the secret).

import { createHmac } from 'node:crypto';

import { GMAIL_CSRF_SCOPE } from './constants';
import { pythonTuple } from './python-values';

/**
 * The exact message `tools.misc.hmac` signs (google_gmail_mixin.py:272-276):
 * repr(('google_gmail_oauth', ('<model>', <id>))).
 */
export function buildGmailCsrfMessage(model: string, id: number): string {
  return pythonTuple([GMAIL_CSRF_SCOPE, [model, id]]);
}

/**
 * _get_gmail_csrf_token (google_gmail_mixin.py:265-276): HMAC-SHA256 hex of the
 * CSRF message, keyed by the database secret. The ir.config_parameter read and
 * the `env(su=True)` escalation are the caller's; an empty secret raises like
 * odoo/tools/misc.py:1816-1818.
 */
export function computeGmailCsrfToken(
  secret: string | Uint8Array,
  model: string,
  id: number,
): string {
  const key = typeof secret === 'string' ? new TextEncoder().encode(secret) : secret;
  if (!key.length) throw new Error('Non-empty secret required');
  return createHmac('sha256', key).update(buildGmailCsrfMessage(model, id)).digest('hex');
}

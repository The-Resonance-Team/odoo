// Pure port of the auth_totp_mail identity credential normalization.
// Source: odoo-old/addons/auth_totp_mail/models/ir_http.py (pinned
// 67611077d3ee) _check_identity :11-16.

import { TotpMailError } from './errors';

/** The auth method whose token is a whitespace-grouped 6-digit code. */
export const TOTP_MAIL_AUTH_METHOD = 'totp_mail';

export interface IdentityCredential {
  readonly type?: string | null;
  readonly token?: string | number | null;
}

/** The mail credential after normalization: the token is an integer. */
export type NormalizedIdentityCredential<T extends IdentityCredential> = Omit<T, 'token'> & {
  readonly token: number;
};

/**
 * int(text) for the text left after removing whitespace: an optional sign,
 * digits, and single underscores between digits. Throws
 * TotpMailError('invalid-token') where Python raises ValueError.
 */
export function pythonInt(text: string): number {
  if (!/^[+-]?\d(?:_?\d)*$/.test(text)) {
    throw new TotpMailError('invalid-token', `invalid literal for int() with base 10: '${text}'`);
  }
  return Number(text.replace(/_/g, ''));
}

/**
 * _check_identity (:11-16): for a mail-TOTP credential, strip every whitespace
 * character from the token and parse it as an integer. Other credentials are
 * returned untouched. Odoo mutates the dict; the port returns a copy.
 */
export function normalizeTotpMailCredential<T extends IdentityCredential>(
  credential: T,
): T | NormalizedIdentityCredential<T> {
  if (credential.type !== TOTP_MAIL_AUTH_METHOD) {
    return credential;
  }
  const raw =
    typeof credential.token === 'number' ? String(credential.token) : (credential.token ?? '');
  return { ...credential, token: pythonInt(raw.replace(/\s/g, '')) };
}

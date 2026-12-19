// The otpauth key URI of the Odoo 20 auth_totp wizard.
// Source: odoo-old/addons/auth_totp/wizard/auth_totp_wizard.py:33-55
// (pinned 67611077d3ee)
//
// The QR code image itself (qrcode.make(...).save(...)) is out of scope: this
// module only builds the URI it encodes.

import { compressTotpSecret } from './secret';
import { TOTP_ALGORITHM, TOTP_DIGITS, TOTP_TIMESTEP } from './totp';

/** Characters urllib.parse.quote never escapes. */
const ALWAYS_SAFE = /[A-Za-z0-9_.\-~]/;

/** urllib.parse.quote(value, safe): UTF-8 bytes, safe ASCII kept as-is. */
function quote(value: string, safe: string): string {
  let quoted = '';
  for (const byte of new TextEncoder().encode(value)) {
    const character = String.fromCharCode(byte);
    if (ALWAYS_SAFE.test(character) || safe.includes(character)) {
      quoted += character;
    } else {
      quoted += `%${byte.toString(16).toUpperCase().padStart(2, '0')}`;
    }
  }
  return quoted;
}

/** urllib.parse.quote_plus: quote with an empty safe set, spaces become '+'. */
function quotePlus(value: string): string {
  return quote(value, '').replace(/%20/g, '+');
}

export interface TotpKeyUriInput {
  /** Request host or company display name in Odoo (wizard:36-38). */
  readonly issuer: string;
  readonly login: string;
  readonly secret: string;
}

/**
 * _compute_qrcode URL (wizard/auth_totp_wizard.py:39-51):
 * otpauth://totp/<issuer>:<login>?secret=...&issuer=...&algorithm=SHA1&digits=6&period=30
 *
 * The label keeps the colon unescaped (safe=':'); the query is form-encoded in
 * the dict order. The secret is only compressed, never upper-cased.
 */
export function buildTotpKeyUri(input: TotpKeyUriInput): string {
  const label = quote(`${input.issuer}:${input.login}`, ':');
  const parameters: readonly (readonly [string, string])[] = [
    ['secret', compressTotpSecret(input.secret)],
    ['issuer', input.issuer],
    ['algorithm', TOTP_ALGORITHM.toUpperCase()],
    ['digits', String(TOTP_DIGITS)],
    ['period', String(TOTP_TIMESTEP)],
  ];
  const query = parameters
    .map(([name, value]) => `${quotePlus(name)}=${quotePlus(value)}`)
    .join('&');
  return `otpauth://totp/${label}?${query}`;
}

// Payment access tokens.
// Source: Odoo 20 addons/payment/utils.py:23-57
// (`generate_access_token`, `check_access_token`) and
// odoo/tools/misc.py:1797-1824 (`hmac`).
//
// Odoo derives the key from the database secret, which is a database
// parameter: the caller supplies it here. The token itself is pure.

import { createHmac } from 'node:crypto';

import { constantTimeEquals } from './signature';
import { pythonStr, pythonTupleRepr, type PythonScalar } from './python-values';

/** Values convertible to a string and joined for a token. */
export type AccessTokenValue = PythonScalar;

/** The HMAC scope used by Odoo's access tokens. */
const ACCESS_TOKEN_SCOPE = 'generate_access_token';

/**
 * The message Odoo signs: `repr((scope, "|".join(str(val) ...)))`, computed
 * by `hmac` (misc.py:1819-1824) around `generate_access_token`
 * (utils.py:23-40).
 */
export function accessTokenMessage(values: readonly AccessTokenValue[]): string {
  const tokenString = values.map(pythonStr).join('|');
  return pythonTupleRepr(ACCESS_TOKEN_SCOPE, tokenString);
}

/**
 * Generate an access token for the given values.
 *
 * Odoo `generate_access_token` (utils.py:23-40) HMAC-SHA256-signs the joined
 * values with the database secret in sudo mode. The secret is caller
 * supplied; the message construction is `accessTokenMessage`.
 */
export function generateAccessToken(secret: string, values: readonly AccessTokenValue[]): string {
  return createHmac('sha256', secret).update(accessTokenMessage(values), 'utf8').digest('hex');
}

/**
 * Check an access token against the values used to generate it.
 *
 * Odoo `check_access_token` (utils.py:42-57): a falsy token fails, and the
 * comparison against the freshly generated token is constant time.
 */
export function checkAccessToken(
  accessToken: string | null | undefined,
  secret: string,
  values: readonly AccessTokenValue[],
): boolean {
  if (!accessToken) return false;
  return constantTimeEquals(accessToken, generateAccessToken(secret, values));
}

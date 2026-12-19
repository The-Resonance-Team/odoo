// Token validation RPC decisions of Odoo 20 auth_oauth.
// Source: odoo-old/addons/auth_oauth/models/res_users.py:47-60

export const AUTHORIZATION_HEADER_PARAM = 'auth_oauth.authorization_header';

export interface OAuthRpcRequestInput {
  readonly endpoint: string;
  readonly accessToken: string;
  readonly authorizationHeader: boolean;
}

export interface OAuthRpcRequestPlan {
  readonly url: string;
  readonly headers: Record<string, string>;
  readonly params: Record<string, string>;
}

/**
 * `_auth_oauth_rpc` request shape: a bearer header when the
 * `auth_oauth.authorization_header` parameter is set, else the access token as
 * a query parameter. The GET itself is the caller's.
 *
 * Odoo: addons/auth_oauth/models/res_users.py:47-52.
 */
export function planOAuthRpcRequest(input: OAuthRpcRequestInput): OAuthRpcRequestPlan {
  if (input.authorizationHeader) {
    return {
      url: input.endpoint,
      headers: { Authorization: `Bearer ${input.accessToken}` },
      params: {},
    };
  }
  return {
    url: input.endpoint,
    headers: {},
    params: { access_token: input.accessToken },
  };
}

export interface WwwAuthenticateChallenge {
  readonly type: string;
  readonly params: Record<string, string>;
}

/**
 * A parsed `WWW-Authenticate` header (werkzeug's `WWWAuthenticate.from_header`
 * or `parse_www_authenticate_header`): the lowercased scheme and its
 * parameters. Only the first challenge is read, matching Odoo reading one
 * header value.
 *
 * Odoo: addons/auth_oauth/models/res_users.py:9-12,56-58.
 */
export function parseWwwAuthenticate(
  header: string | null | undefined,
): WwwAuthenticateChallenge | null {
  if (!header) {
    return null;
  }
  const match = /^([A-Za-z][A-Za-z0-9_-]*)\s*([\s\S]*)$/.exec(header.trim());
  if (!match) {
    return null;
  }
  const type = match[1].toLowerCase();
  const rest = match[2];
  const params: Record<string, string> = {};
  let index = 0;
  while (index < rest.length) {
    while (index < rest.length && /[\s,]/.test(rest[index])) {
      index += 1;
    }
    if (index >= rest.length) {
      break;
    }
    const keyMatch = /^([A-Za-z0-9_-]+)\s*=\s*/.exec(rest.slice(index));
    if (!keyMatch) {
      break;
    }
    const key = keyMatch[1].toLowerCase();
    index += keyMatch[0].length;
    let entry = '';
    if (rest[index] === '"') {
      index += 1;
      while (index < rest.length) {
        if (rest[index] === '\\' && index + 1 < rest.length) {
          entry += rest[index + 1];
          index += 2;
        } else if (rest[index] === '"') {
          index += 1;
          break;
        } else {
          entry += rest[index];
          index += 1;
        }
      }
    } else {
      const start = index;
      while (index < rest.length && rest[index] !== ',') {
        index += 1;
      }
      entry = rest.slice(start, index).trim();
    }
    params[key] = entry;
  }
  return { type, params };
}

export interface OAuthRpcResponseInput {
  readonly ok: boolean;
  readonly json?: unknown;
  readonly wwwAuthenticate?: string | null;
}

/**
 * The response decision of `_auth_oauth_rpc`: a successful response returns
 * its JSON as-is (it may still carry an error), otherwise a bearer challenge
 * with an error is returned as its parameter mapping, else `invalid_request`.
 * Reading the body and the header is the caller's.
 *
 * Odoo: addons/auth_oauth/models/res_users.py:53-60.
 */
export function interpretOAuthRpcResponse(input: OAuthRpcResponseInput): unknown {
  if (input.ok) {
    return input.json;
  }
  const challenge = parseWwwAuthenticate(input.wwwAuthenticate);
  if (challenge && challenge.type === 'bearer' && 'error' in challenge.params) {
    return { ...challenge.params };
  }
  return { error: 'invalid_request' };
}

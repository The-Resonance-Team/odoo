// State payload of the OAuth login flow.
// Odoo: odoo-old/addons/auth_oauth/controllers/main.py
//   get_state :49-61
//   signin    :99-132
//   oea       :160-188

import { pythonJsonDumps, urlQuotePlus, urlUnquotePlus } from './url';

export interface OAuthStatePayload {
  readonly d: string;
  readonly p: number | string;
  readonly r?: string;
  readonly t?: string;
  readonly a?: string | number;
  readonly m?: string | number;
  readonly c?: Record<string, unknown>;
}

export type OAuthState = OAuthStatePayload & { readonly r: string };

export interface OAuthStateInput {
  readonly db: string;
  readonly providerId: number | string;
  readonly redirect?: string | null;
  readonly urlRoot: string;
  readonly token?: string | null;
}

/**
 * `get_state` redirect normalization: a missing redirect is `web`; a value
 * that does not start with `//`, `http://` or `https://` is prefixed with the
 * request root, dropping one leading slash. Odoo's `url_root` ends with `/`.
 *
 * Odoo: addons/auth_oauth/controllers/main.py:49-52.
 */
export function normalizeOAuthRedirect(
  redirect: string | null | undefined,
  urlRoot: string,
): string {
  const target = redirect || 'web';
  if (target.startsWith('//') || target.startsWith('http://') || target.startsWith('https://')) {
    return target;
  }
  return `${urlRoot}${target.startsWith('/') ? target.slice(1) : target}`;
}

/**
 * `get_state`: the callback state payload with the database, the provider id,
 * the quoted redirect and, when present, the signup token.
 *
 * Odoo: addons/auth_oauth/controllers/main.py:49-61.
 */
export function buildOAuthState(input: OAuthStateInput): OAuthState {
  const state: { d: string; p: number | string; r: string; t?: string } = {
    d: input.db,
    p: input.providerId,
    r: urlQuotePlus(normalizeOAuthRedirect(input.redirect, input.urlRoot)),
  };
  if (input.token) {
    state.t = input.token;
  }
  return state;
}

/**
 * `json.dumps(state)` with Python's default separators and ASCII escaping.
 *
 * Odoo: addons/auth_oauth/controllers/main.py:43,188.
 */
export function serializeOAuthState(state: OAuthStatePayload): string {
  return pythonJsonDumps(state);
}

export type OAuthStateParse =
  | { readonly ok: true; readonly state: OAuthStatePayload }
  | { readonly ok: false; readonly error: 'invalid-json' | 'invalid-state' };

/**
 * `json.loads(kw['state'])` plus the keys `signin` reads: `d` and `p` are
 * required and `r`, `t`, `a`, `m`, `c` are optional. Odoo indexes the dict
 * directly, so a missing key raises and the controller reports the generic
 * OAuth error; this port reports `invalid-state` for a missing or mistyped
 * key instead.
 *
 * Odoo: addons/auth_oauth/controllers/main.py:99-132,160-188.
 */
export function parseOAuthState(raw: string): OAuthStateParse {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'invalid-json' };
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { ok: false, error: 'invalid-state' };
  }
  const record = value as Record<string, unknown>;
  const { d, p } = record;
  if (typeof d !== 'string' || !(typeof p === 'string' || typeof p === 'number')) {
    return { ok: false, error: 'invalid-state' };
  }
  const state: {
    d: string;
    p: number | string;
    r?: string;
    t?: string;
    a?: string | number;
    m?: string | number;
    c?: Record<string, unknown>;
  } = { d, p };
  if ('r' in record) {
    if (typeof record.r !== 'string') return { ok: false, error: 'invalid-state' };
    state.r = record.r;
  }
  if ('t' in record) {
    if (typeof record.t !== 'string') return { ok: false, error: 'invalid-state' };
    state.t = record.t;
  }
  for (const key of ['a', 'm'] as const) {
    const entry = record[key];
    if (key in record) {
      if (!(typeof entry === 'string' || typeof entry === 'number')) {
        return { ok: false, error: 'invalid-state' };
      }
      state[key] = entry;
    }
  }
  if ('c' in record) {
    const context = record.c;
    if (typeof context !== 'object' || context === null || Array.isArray(context)) {
      return { ok: false, error: 'invalid-state' };
    }
    state.c = context as Record<string, unknown>;
  }
  return { ok: true, state };
}

/**
 * `clean_context(state.get('c', {}))`: drop every key starting with
 * `default_` before updating the request context.
 *
 * Odoo: addons/auth_oauth/controllers/main.py:110 and
 * odoo/tools/misc.py:927-931.
 */
export function cleanOAuthContext(context: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(context).filter(([key]) => !key.startsWith('default_')));
}

export interface SigninRedirectState {
  readonly r?: string;
  readonly a?: string | number;
  readonly m?: string | number;
}

/**
 * The post-login URL: the quoted `r` redirect wins, then the `a` action, then
 * the `m` menu, else `/odoo`.
 *
 * Odoo: addons/auth_oauth/controllers/main.py:123-132.
 */
export function resolveSigninRedirect(state: SigninRedirectState): string {
  const redirect = state.r ? urlUnquotePlus(state.r) : false;
  if (redirect) {
    return redirect;
  }
  if (state.a) {
    return `/odoo/action-${state.a}`;
  }
  if (state.m) {
    return `/odoo?menu_id=${state.m}`;
  }
  return '/odoo';
}

export interface OeaState extends OAuthStatePayload {
  readonly c: { readonly no_user_creation: true };
}

/**
 * The state `/auth_oauth/oea` forwards to `signin`: the database, the
 * Odoo.com provider id and a context that forbids user creation.
 *
 * Odoo: addons/auth_oauth/controllers/main.py:182-188.
 */
export function buildOeaState(db: string, providerId: number | string): OeaState {
  return { d: db, p: providerId, c: { no_user_creation: true } };
}

/**
 * The database of `/auth_oauth/oea`: the `db` parameter, else the request
 * database; null when neither exists (Odoo raises BadRequest). The
 * `db_filter` check is the caller's.
 *
 * Odoo: addons/auth_oauth/controllers/main.py:163-167.
 */
export function resolveOeaDatabase(
  kwDb: string | null | undefined,
  requestDb: string | null | undefined,
): string | null {
  const db = kwDb || requestDb;
  return db || null;
}

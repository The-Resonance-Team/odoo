// Pure ports of Odoo 20 microsoft_account/controllers/main.py (pinned
// odoo-old 67611077d3ee): the OAuth callback decisions and its URL helper.
// HTTP routing, redirects, the token exchange and the res.users write stay
// with the caller.

import type { QueryParameter } from './microsoft-url';
import { decodeQuery, stripSlashes, urlEncodeEntries } from './microsoft-url';

/** The `state` Odoo puts in the authorize URI, as read back from the callback. */
export interface MicrosoftAuthState {
  readonly s?: string;
  readonly f?: string;
  readonly d?: string;
  readonly u?: string;
}

/** `json.loads(kw.get('state', '{}'))` (:17); invalid JSON throws like Python. */
export function decodeAuthState(rawState?: string | null): MicrosoftAuthState {
  return JSON.parse(rawState ?? '{}') as MicrosoftAuthState;
}

/** The `BadRequest` guard at :20-21: a service is required, and a code needs a return URL. */
export function isInvalidAuthCallback(input: {
  readonly state: MicrosoftAuthState;
  readonly code?: string | null;
}): boolean {
  return !input.state.s || Boolean(input.code && !input.state.f);
}

/**
 * `_build_url_w_params` (:23-39): merge query parameters into a URL. With
 * `removeDuplicates` a repeated key keeps its first value and its position,
 * then the new value replaces it; without it a value joins its key's group
 * (like werkzeug MultiDict.update) and a new key is appended.
 */
export function buildUrlWithParams(
  urlString: string,
  queryParams: Readonly<Record<string, string>>,
  removeDuplicates = true,
): string {
  const fragmentIndex = urlString.indexOf('#');
  const fragment = fragmentIndex >= 0 ? urlString.slice(fragmentIndex) : '';
  const withoutFragment = fragmentIndex >= 0 ? urlString.slice(0, fragmentIndex) : urlString;
  const queryIndex = withoutFragment.indexOf('?');
  const path = queryIndex >= 0 ? withoutFragment.slice(0, queryIndex) : withoutFragment;
  const query = queryIndex >= 0 ? withoutFragment.slice(queryIndex + 1) : '';

  const pairs = decodeQuery(query);
  const merged: QueryParameter[] = removeDuplicates
    ? mergeFirst(pairs, queryParams)
    : mergeKeepingDuplicates(pairs, queryParams);

  const encoded = urlEncodeEntries(merged);
  return `${path}${encoded ? `?${encoded}` : ''}${fragment}`;
}

function mergeFirst(
  pairs: ReadonlyArray<QueryParameter>,
  queryParams: Readonly<Record<string, string>>,
): QueryParameter[] {
  const merged = new Map<string, string>();
  for (const [key, value] of pairs) {
    if (!merged.has(key)) merged.set(key, value);
  }
  for (const [key, value] of Object.entries(queryParams)) {
    merged.set(key, value);
  }
  return [...merged.entries()];
}

function mergeKeepingDuplicates(
  pairs: ReadonlyArray<QueryParameter>,
  queryParams: Readonly<Record<string, string>>,
): QueryParameter[] {
  const grouped = new Map<string, string[]>();
  for (const [key, value] of pairs) {
    const values = grouped.get(key);
    if (values) values.push(value);
    else grouped.set(key, [value]);
  }
  for (const [key, value] of Object.entries(queryParams)) {
    const values = grouped.get(key);
    if (values) values.push(value);
    else grouped.set(key, [value]);
  }
  return [...grouped.entries()].flatMap(([key, values]) =>
    values.map((value) => [key, value] as const),
  );
}

/**
 * The parameters appended to the return URL (:41-54): `auth_success` after a
 * code, the Microsoft error, or `Unknown_error`.
 */
export function computeAuthCallbackRedirect(input: {
  readonly code?: string | null;
  readonly error?: string | null;
}): Record<string, string> {
  if (input.code) return { auth_success: 'True' };
  if (input.error) return { error: input.error };
  return { error: 'Unknown_error' };
}

/** `request.httprequest.url_root.strip('/') or request.env.user.get_base_url()` (:42). */
export function resolveMicrosoftBaseUrl(urlRoot: string, userBaseUrl: string): string {
  return stripSlashes(urlRoot) || userBaseUrl;
}

/** The `redirect_uri` sent to Microsoft (:46). */
export function computeMicrosoftRedirectUri(baseUrl: string): string {
  return `${baseUrl}/microsoft_account/authentication`;
}

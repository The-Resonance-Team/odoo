// The authorization redirect of the mail plugin authenticate controller.
// Source: odoo-old/addons/mail_plugin/controllers/authenticate.py (pinned
// 67611077d3ee): auth_confirm :34-56. Query parsing and encoding mirror
// werkzeug.urls.url_parse/decode_query/url_encode/replace/to_url.

/** `name = friendlyname if not info else f'{friendlyname}: {info}'` (:48). */
export function computeAuthAppName(friendlyName: string, info?: string | null): string {
  return info ? `${friendlyName}: ${info}` : friendlyName;
}

export interface AuthRedirectInput {
  /** Absolute URL the plugin expects the answer on. */
  readonly redirect: string;
  /** Truthiness of the posted `do` parameter: the user allowed the app. */
  readonly accepted: boolean;
  readonly scope: string;
  readonly friendlyName: string;
  readonly info?: string | null;
  /** The Gmail connector state, echoed back (:50-54). */
  readonly state?: string | null;
  /** `_generate_auth_code(scope, name)`; see encodeAuthCode. */
  readonly generateAuthCode: (scope: string, name: string) => string;
}

/** werkzeug.urls.url_encode of one key or value: Python's quote_plus. */
function quotePlus(value: string): string {
  return encodeURIComponent(value)
    .replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%20/g, '+');
}

function urlEncode(params: URLSearchParams): string {
  return [...params].map(([key, value]) => `${quotePlus(key)}=${quotePlus(value)}`).join('&');
}

/**
 * `auth_confirm(...)` (:34-56): merge success/state (and auth_code when
 * allowed) into the redirect query and return the updated URL. The
 * redirect is absolute, as the plugin sends it; relative URLs are not
 * handled (see the ledger).
 */
export function buildAuthRedirect(input: AuthRedirectInput): string {
  const url = new URL(input.redirect);
  const params = url.searchParams;
  const state = input.state ?? '';
  if (input.accepted) {
    const name = computeAuthAppName(input.friendlyName, input.info);
    params.set('success', '1');
    params.set('auth_code', input.generateAuthCode(input.scope, name));
    params.set('state', state);
  } else {
    params.set('success', '0');
    params.set('state', state);
  }
  url.search = urlEncode(params);
  return url.toString();
}

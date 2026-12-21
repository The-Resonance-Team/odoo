// The Outlook bearer-token authentication decision.
// Source: odoo-old/addons/mail_plugin/models/ir_http.py (pinned
// 67611077d3ee): IrHttp._auth_method_outlook :17-33.

/** The API-key scope the mail plugin accepts (ir_http.py:26). */
export const OUTLOOK_SCOPE = 'odoo.plugin.outlook';

/** `res.users.apikeys._check_credentials`: the user id, or null when invalid. */
export type OutlookCredentialsCheck = (scope: string, key: string) => number | null;

export interface OutlookAuthInput {
  /** The raw `Authorization` request header, if any. */
  readonly authorizationHeader: string | null | undefined;
  readonly checkCredentials: OutlookCredentialsCheck;
}

export type OutlookAuthResult =
  | {
      readonly kind: 'unauthorized';
      readonly reason: 'Access token missing' | 'Access token invalid';
      readonly wwwAuthenticate: 'bearer';
    }
  | { readonly kind: 'authenticated'; readonly userId: number; readonly accessToken: string };

/**
 * `_auth_method_outlook(routing)` (ir_http.py:17-33): require the header, strip
 * one exact `Bearer ` prefix, then check the key against the Outlook scope.
 * The resulting `request.update_env(user=...)` and `update_context` are the
 * caller's.
 */
export function decideOutlookAuth(input: OutlookAuthInput): OutlookAuthResult {
  const header = input.authorizationHeader;
  if (!header) {
    return { kind: 'unauthorized', reason: 'Access token missing', wwwAuthenticate: 'bearer' };
  }
  const accessToken = header.startsWith('Bearer ') ? header.slice(7) : header;
  const userId = input.checkCredentials(OUTLOOK_SCOPE, accessToken);
  if (!userId) {
    return { kind: 'unauthorized', reason: 'Access token invalid', wwwAuthenticate: 'bearer' };
  }
  return { kind: 'authenticated', userId, accessToken };
}

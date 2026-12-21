// The authorization page decision of the mail plugin authenticate controller.
// Source: odoo-old/addons/mail_plugin/controllers/authenticate.py (pinned
// 67611077d3ee): auth :21-32.

export const ONLY_INTERNAL_USERS_ERROR =
  'Access Error: Only Internal Users can link their inboxes to this database.';

export const AUTH_TEMPLATE = 'mail_plugin.app_auth';
export const AUTH_ERROR_TEMPLATE = 'mail_plugin.app_error';

export type AuthPagePlan =
  | {
      readonly kind: 'error';
      readonly template: typeof AUTH_ERROR_TEMPLATE;
      readonly error: string;
    }
  | { readonly kind: 'render'; readonly template: typeof AUTH_TEMPLATE };

/**
 * `auth()` (:21-32): a non-internal user gets the error page; an internal
 * user gets the allow/deny form. Rendering itself is the caller's.
 */
export function planAuthPage(isInternal: boolean): AuthPagePlan {
  if (!isInternal) {
    return { kind: 'error', template: AUTH_ERROR_TEMPLATE, error: ONLY_INTERNAL_USERS_ERROR };
  }
  return { kind: 'render', template: AUTH_TEMPLATE };
}

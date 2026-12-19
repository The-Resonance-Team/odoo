// Port of the reset-password decisions in auth_signup/models/res_users.py
// (Odoo 20 @ 67611077d3ee): login/email lookup, access guards, template
// selection, mail-error mapping and the notification messages. Searching,
// writing and sending mail stay with the caller.

/** The two searches `reset_password` runs, as user ids. */
export interface ResetUserSearch {
  readonly loginMatches: readonly number[];
  readonly emailMatches: readonly number[];
}

export type ResetPasswordTarget =
  | { readonly kind: 'user'; readonly userId: number }
  | { readonly kind: 'error'; readonly message: string };

/**
 * `reset_password` (models/res_users.py:140-151): search by login first, only
 * fall back to the case-insensitive email search when that finds nothing, and
 * reject none or several matches with the exact Odoo messages.
 */
export function resolveResetPasswordTarget(search: ResetUserSearch): ResetPasswordTarget {
  const users = search.loginMatches.length > 0 ? search.loginMatches : search.emailMatches;
  if (users.length === 0) {
    return { kind: 'error', message: 'No account found for this login' };
  }
  if (users.length > 1) {
    return { kind: 'error', message: 'Multiple accounts found for this login' };
  }
  return { kind: 'user', userId: users[0] };
}

/** `action_reset_password` (models/res_users.py:153-163): signup vs reset mail. */
export function resetPasswordSignupType(createUser: boolean): 'signup' | 'reset' {
  return createUser ? 'signup' : 'reset';
}

/**
 * `action_reset_password` (models/res_users.py:153-163): the UserError text
 * for a MailDeliveryException. Only a connection-refused second argument gets
 * the mail-server message; anything else gets the generic delivery one.
 */
export function resetPasswordMailErrorMessage(connectionRefused: boolean): string {
  if (connectionRefused) {
    return 'Could not contact the mail server, please check your outgoing email server configuration';
  }
  return 'There was an error when trying to deliver your Email, please check your configuration';
}

export interface ResetPasswordLinkAccess {
  readonly isAdmin: boolean;
  readonly isSelf: boolean;
  readonly active: boolean;
}

/**
 * `get_reset_password_link` (models/res_users.py:165-177): the AccessError and
 * UserError guards, in Odoo order. Null means the link may be generated.
 */
export function checkResetPasswordLinkAccess(access: ResetPasswordLinkAccess): string | null {
  if (!access.isAdmin) {
    return 'Only administrators can generate reset password link.';
  }
  if (access.isSelf) {
    return 'You cannot perform this action on your own user.';
  }
  if (!access.active) {
    return 'You cannot perform this action on an archived user.';
  }
  return null;
}

export interface ResetPasswordActionConditions {
  readonly installMode?: boolean;
  readonly importFile?: boolean;
  readonly hasArchivedUser?: boolean;
}

export type ResetPasswordActionGate =
  | { readonly kind: 'skip' }
  | { readonly kind: 'error'; readonly message: string }
  | { readonly kind: 'proceed' };

/**
 * `_action_reset_password` (models/res_users.py:179-267) guards: install and
 * import mode do nothing, an archived user is refused.
 */
export function resetPasswordActionGate(
  conditions: ResetPasswordActionConditions,
): ResetPasswordActionGate {
  if (conditions.installMode || conditions.importFile) {
    return { kind: 'skip' };
  }
  if (conditions.hasArchivedUser) {
    return { kind: 'error', message: 'You cannot perform this action on an archived user.' };
  }
  return { kind: 'proceed' };
}

export interface ResetPasswordTemplateConditions {
  readonly createUser: boolean;
  readonly isInternal: boolean;
}

/**
 * `_action_reset_password` (models/res_users.py:188-200): on account creation
 * an internal user gets the set-password template and a portal user the portal
 * one; a plain reset sends no template and renders the reset mail instead.
 */
export function resetPasswordTemplateKind(
  conditions: ResetPasswordTemplateConditions,
): 'internal' | 'portal' | null {
  if (!conditions.createUser) {
    return null;
  }
  return conditions.isInternal ? 'internal' : 'portal';
}

/** `_action_reset_password`: the missing-email UserError, formatted. */
export function missingEmailMessage(userName: string): string {
  return `Cannot send email: user ${userName} has no email address.`;
}

/**
 * `_action_reset_password` (models/res_users.py:262-267): the notification
 * shown after the mails, chosen by the signup type.
 */
export function resetPasswordNotificationMessage(signupType: string): string {
  return signupType === 'reset'
    ? 'A reset password link was sent by email'
    : 'Sign-up link sent by email!';
}

// Port of the auth_signup configuration decisions
// (auth_signup/models/res_users.py, controllers/main.py and
// data/ir_config_parameter_data.xml, Odoo 20 @ 67611077d3ee).

/** `_get_signup_invitation_scope` fallback when the parameter is unset or empty. */
export const DEFAULT_INVITATION_SCOPE = 'b2b';

/** `auth_signup.invitation_scope` value written on install (data xml). */
export const INSTALLED_INVITATION_SCOPE = 'b2c';

/** `auth_signup.reset_password` value written on install (data xml). */
export const INSTALLED_RESET_PASSWORD_ENABLED = true;

/** The configuration keys read by the addon. */
export const INVITATION_SCOPE_PARAM = 'auth_signup.invitation_scope';
export const RESET_PASSWORD_PARAM = 'auth_signup.reset_password';
export const SIGNUP_VALIDITY_PARAM = 'auth_signup.signup.validity.hours';
export const RESET_VALIDITY_PARAM = 'auth_signup.reset_password.validity.hours';

export interface AuthSignupConfig {
  readonly disable_database_manager: boolean;
  readonly signup_enabled: boolean;
  readonly reset_password_enabled: boolean;
}

/**
 * `_get_signup_invitation_scope` (models/res_users.py:97-99): the configured
 * scope, or 'b2b' when it is unset or empty. The data file installs 'b2c', but
 * the method's own fallback stays 'b2b'.
 */
export function signupInvitationScope(configuredScope?: string | null): string {
  return configuredScope || DEFAULT_INVITATION_SCOPE;
}

export interface AuthSignupConfigOptions {
  /** `tools.config['list_db']`. */
  readonly listDb: boolean;
  readonly invitationScope?: string | null;
  readonly resetPasswordEnabled?: boolean | null;
}

/**
 * `get_auth_signup_config` (controllers/main.py:138-145): the login page
 * feature flags. Free signup is offered only in the b2c scope, and the
 * database manager is hidden when listing databases is disabled.
 */
export function getAuthSignupConfig(options: AuthSignupConfigOptions): AuthSignupConfig {
  return {
    disable_database_manager: !options.listDb,
    signup_enabled: signupInvitationScope(options.invitationScope) === 'b2c',
    reset_password_enabled: Boolean(options.resetPasswordEnabled),
  };
}

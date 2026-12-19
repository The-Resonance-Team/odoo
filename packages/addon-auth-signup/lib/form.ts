// Port of the signup and reset-password page helpers in
// auth_signup/controllers/main.py (Odoo 20 @ 67611077d3ee): the rendering
// context, the form validation, the page gates and the error/success
// outcomes. HTTP routing, rendering, sessions and redirects stay with the
// caller.

import type { AuthSignupConfig } from './config';
import type { SignupTokenInfo } from './signup';

/** `SIGN_UP_REQUEST_PARAMS` (addons/web/controllers/home.py:30-33). */
export const SIGN_UP_REQUEST_PARAMS = [
  'db',
  'login',
  'debug',
  'token',
  'message',
  'error',
  'scope',
  'mode',
  'redirect',
  'redirect_hostname',
  'email',
  'name',
  'partner_id',
  'password',
  'confirm_password',
  'city',
  'country_id',
  'lang',
  'signup_email',
] as const;

/** `single_email_re` (odoo/tools/mail.py:804), the same pattern. */
export const SINGLE_EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,63}$/;

export interface BuildSignupQContextOptions {
  readonly params: Readonly<Record<string, unknown>>;
  readonly config: AuthSignupConfig;
  /** `request.session['auth_signup_token']`. */
  readonly sessionToken?: string | null;
  /** `_signup_retrieve_info(token)`; null when the token is invalid. */
  readonly tokenInfo?: SignupTokenInfo | null;
}

/**
 * `get_auth_signup_qcontext` (controllers/main.py:147-162): keep the known
 * request parameters, add the config flags, fall back to the session token,
 * and merge the token information without overriding anything already there.
 * An invalid token adds the error and `invalid_token` instead.
 */
export function buildSignupQContext(options: BuildSignupQContextOptions): Record<string, unknown> {
  const qcontext: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(options.params)) {
    if ((SIGN_UP_REQUEST_PARAMS as readonly string[]).includes(key)) {
      qcontext[key] = value;
    }
  }
  Object.assign(qcontext, options.config);
  if (!qcontext.token && options.sessionToken) {
    qcontext.token = options.sessionToken;
  }
  if (qcontext.token) {
    if (!options.tokenInfo) {
      qcontext.error = 'Invalid signup token';
      qcontext.invalid_token = true;
    } else {
      for (const [key, value] of Object.entries(options.tokenInfo)) {
        if (!(key in qcontext)) {
          qcontext[key] = value;
        }
      }
    }
  }
  return qcontext;
}

export interface SignupFormValues {
  login?: string;
  name?: string;
  password?: string;
  lang?: string;
  tz?: string;
}

export type SignupFormResult =
  | { readonly ok: true; readonly values: SignupFormValues }
  | { readonly ok: false; readonly message: string };

export interface PrepareSignupFormOptions {
  readonly qcontext: Readonly<Record<string, unknown>>;
  /** True on the signup page, where the login is an email address. */
  readonly validateEmail?: boolean;
  readonly installedLangCodes?: readonly string[];
  readonly contextLang?: string | null;
  /** `request.cookies['tz']`. */
  readonly browserTimezone?: string | null;
  /** `odoo.tools.date_utils.all_timezones`. */
  readonly allTimezones?: readonly string[];
}

/**
 * `_prepare_signup_values` (controllers/main.py:164-183): the login, name and
 * password values, the password confirmation check, the optional email check,
 * and the context language and browser timezone when they are supported. The
 * Odoo `if not values` test is unreachable because the dict always has three
 * keys, so it raises nothing here either.
 */
export function prepareSignupFormValues(options: PrepareSignupFormOptions): SignupFormResult {
  const values: SignupFormValues = {
    login: asString(options.qcontext.login),
    name: asString(options.qcontext.name),
    password: asString(options.qcontext.password),
  };
  if (values.password !== options.qcontext.confirm_password) {
    return { ok: false, message: 'Passwords do not match; please retype them.' };
  }
  if (
    options.validateEmail &&
    !(typeof values.login === 'string' && SINGLE_EMAIL_RE.test(values.login))
  ) {
    return { ok: false, message: 'Invalid email; please enter a valid email address.' };
  }
  const lang = options.contextLang;
  if (lang && (options.installedLangCodes ?? []).includes(lang)) {
    values.lang = lang;
  }
  if (options.browserTimezone && isValidTimeZone(options.browserTimezone)) {
    if ((options.allTimezones ?? []).includes(options.browserTimezone)) {
      values.tz = options.browserTimezone;
    }
  }
  return { ok: true, values };
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

/**
 * `web_auth_signup` / `web_auth_reset_password` (controllers/main.py:44-136)
 * entry gate: the page only exists with a token or the matching feature.
 */
export function authPageGate(options: {
  readonly hasToken: boolean;
  readonly enabled: boolean;
}): 'not-found' | 'allowed' {
  return !options.hasToken && !options.enabled ? 'not-found' : 'allowed';
}

export type SignupErrorKind = 'user-error' | 'signup-error' | 'assertion';

export interface SignupErrorOutcomeOptions {
  readonly kind: SignupErrorKind;
  readonly message: string;
  /** A user already exists for the submitted login. */
  readonly loginAlreadyRegistered: boolean;
}

/**
 * `web_auth_signup` (controllers/main.py:70-81): a UserError shows its own
 * message; a SignupError or assertion shows the duplicate-email message when
 * the login exists, else 'Could not create a new account.' plus the error.
 */
export function signupErrorOutcome(options: SignupErrorOutcomeOptions): string {
  if (options.kind === 'user-error') {
    return options.message;
  }
  if (options.loginAlreadyRegistered) {
    return 'Another user is already registered using this email address.';
  }
  return `Could not create a new account.<br/>${options.message}`;
}

export type ResetPasswordErrorKind = 'user-error' | 'signup-error' | 'other';

export interface ResetPasswordErrorOutcomeOptions {
  readonly kind: ResetPasswordErrorKind;
  readonly message: string;
}

/**
 * `web_auth_reset_password` (controllers/main.py:116-124): a UserError shows
 * its message, a SignupError becomes 'Could not reset your password', and any
 * other error is shown as is.
 */
export function resetPasswordErrorOutcome(options: ResetPasswordErrorOutcomeOptions): string {
  if (options.kind === 'user-error') {
    return options.message;
  }
  if (options.kind === 'signup-error') {
    return 'Could not reset your password';
  }
  return options.message;
}

export interface SignupEmailRedirectOptions {
  /** `qcontext['signup_email']`; null when the key is absent. */
  readonly signupEmail: string | null;
  /** The user found by email with state other than new. */
  readonly user: { readonly login: string } | null;
}

/**
 * `web_auth_signup` / `web_auth_reset_password` (controllers/main.py:82-86,
 * 126-130): a known, non-invited user goes straight to the login page.
 */
export function signupEmailRedirect(options: SignupEmailRedirectOptions): string | null {
  if (options.signupEmail === null || !options.user) {
    return null;
  }
  const query = new URLSearchParams({ login: options.user.login, redirect: '/web' });
  return `/web/login?${query.toString()}`;
}

export type ResetPasswordPostPlan =
  | { readonly kind: 'signup' }
  | { readonly kind: 'reset'; readonly login: string }
  | { readonly kind: 'error'; readonly message: string };

/**
 * `web_auth_reset_password` (controllers/main.py:105-112): a token resets the
 * password through the signup path, otherwise a login is required and the
 * account lookup starts. Odoo asserts the login; the assertion message is the
 * error text.
 */
export function resetPasswordPostPlan(options: {
  readonly hasToken: boolean;
  readonly login?: string | null;
}): ResetPasswordPostPlan {
  if (options.hasToken) {
    return { kind: 'signup' };
  }
  if (!options.login) {
    return { kind: 'error', message: 'No login provided.' };
  }
  return { kind: 'reset', login: options.login };
}

/**
 * `web_auth_reset_password` (controllers/main.py:107-112): the message after a
 * successful POST, by whether the reset used a token.
 */
export function resetPasswordSuccessMessage(hasToken: boolean): string {
  return hasToken
    ? 'Your password has been reset successfully.'
    : 'Password reset instructions sent to your email address.';
}

function isValidTimeZone(timeZone: string): boolean {
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone }).resolvedOptions().timeZone !== '';
  } catch {
    return false;
  }
}

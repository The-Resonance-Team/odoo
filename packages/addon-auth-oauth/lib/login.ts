// Login-page helpers of Odoo 20 auth_oauth.
// Source: odoo-old/addons/auth_oauth/controllers/main.py
//   OAuthLogin.web_login     :63-87
//   OAuthController.signin   :97-158

export interface LoginRedirectInput {
  readonly method: string;
  readonly sessionUid: number | null | undefined;
  readonly redirect: string | null | undefined;
}

/**
 * `web_login` short circuit: a GET with a session user and a redirect
 * parameter redirects immediately. The response is the caller's.
 *
 * Odoo: addons/auth_oauth/controllers/main.py:66-68.
 */
export function loginRedirectTarget(input: LoginRedirectInput): string | null {
  if (input.method === 'GET' && Boolean(input.sessionUid) && input.redirect) {
    return input.redirect;
  }
  return null;
}

/**
 * The English messages `web_login` shows for the `oauth_error` query codes;
 * any other code shows nothing.
 *
 * Odoo: addons/auth_oauth/controllers/main.py:73-85.
 */
export function oauthLoginErrorMessage(code: string | null | undefined): string | null {
  if (code === '1') {
    return 'Sign up is not allowed on this database.';
  }
  if (code === '2') {
    return 'Access Denied';
  }
  if (code === '3') {
    return 'You do not have access to this database or your invitation has expired. Please ask for an invitation and be sure to follow the link in your invitation email.';
  }
  return null;
}

/**
 * The browser timezone forwarded as `signup_tz`: the cookie must name a zone
 * the runtime accepts and it must be in the supplied `all_timezones`. Odoo
 * keeps `ZoneInfo(browser_tz).key`, which is the given key, so no alias is
 * rewritten here either.
 *
 * Odoo: addons/auth_oauth/controllers/main.py:111-116.
 */
export function resolveSignupTimezone(
  cookieTz: string | null | undefined,
  allTimezones: ReadonlySet<string>,
): string | null {
  if (!cookieTz) {
    return null;
  }
  try {
    Intl.DateTimeFormat(undefined, { timeZone: cookieTz });
  } catch {
    return null;
  }
  return allTimezones.has(cookieTz) ? cookieTz : null;
}

export type SigninErrorKind = 'attribute' | 'access-denied' | 'other';

/**
 * The error fallbacks of `signin`: a missing auth_signup is code 1, an
 * AccessDenied is code 3 and any other exception is code 2. Logging is the
 * caller's.
 *
 * Odoo: addons/auth_oauth/controllers/main.py:143-154.
 */
export function signinErrorUrl(kind: SigninErrorKind): string {
  if (kind === 'attribute') {
    return '/web/login?oauth_error=1';
  }
  if (kind === 'access-denied') {
    return '/web/login?oauth_error=3';
  }
  return '/web/login?oauth_error=2';
}

/**
 * After a signin redirect, a `/web` location is replaced by `/` for a user
 * that is not internal. Parsing is lenient: an unparsable location is kept.
 *
 * Odoo: addons/auth_oauth/controllers/main.py:139-141.
 */
export function adjustLoginRedirect(location: string, isInternal: boolean): string {
  if (isInternal) {
    return location;
  }
  try {
    if (new URL(location, 'http://localhost').pathname === '/web') {
      return '/';
    }
  } catch {
    // Odoo's url_parse never raises; keep the location as given.
  }
  return location;
}

export interface OAuthCredentialValues {
  readonly login: string;
  readonly token: string | null;
  readonly type: 'oauth_token';
}

/**
 * The credential handed to `authenticate` after a successful OAuth signin.
 *
 * Odoo: addons/auth_oauth/controllers/main.py:134.
 */
export function buildOAuthCredential(login: string, token: string | null): OAuthCredentialValues {
  return { login, token, type: 'oauth_token' };
}

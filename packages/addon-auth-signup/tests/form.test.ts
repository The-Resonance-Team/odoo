import { describe, expect, test } from 'bun:test';

import {
  authPageGate,
  buildSignupQContext,
  prepareSignupFormValues,
  resetPasswordErrorOutcome,
  resetPasswordPostPlan,
  resetPasswordSuccessMessage,
  signupEmailRedirect,
  signupErrorOutcome,
  SIGN_UP_REQUEST_PARAMS,
  SINGLE_EMAIL_RE,
  type AuthSignupConfig,
  type SignupFormResult,
  type SignupFormValues,
} from '../index';

function okValues(result: SignupFormResult): SignupFormValues {
  if (!result.ok) {
    throw new Error(result.message);
  }
  return result.values;
}

// Source: odoo-old/addons/auth_signup/controllers/main.py:44-183 and
// odoo-old/addons/web/controllers/home.py:30-33 (Odoo 20 @ 67611077d3ee).

const CONFIG: AuthSignupConfig = {
  disable_database_manager: false,
  signup_enabled: true,
  reset_password_enabled: true,
};

describe('SIGN_UP_REQUEST_PARAMS (web home.py:30-33)', () => {
  test('the same 19 parameters, without csrf_token or foo', () => {
    expect(SIGN_UP_REQUEST_PARAMS).toHaveLength(19);
    expect(SIGN_UP_REQUEST_PARAMS).toContain('token');
    expect(SIGN_UP_REQUEST_PARAMS).toContain('confirm_password');
    expect(SIGN_UP_REQUEST_PARAMS).not.toContain('csrf_token');
    expect(SIGN_UP_REQUEST_PARAMS).not.toContain('foo');
  });
});

describe('buildSignupQContext (main.py:147-162)', () => {
  test('filters the request parameters and adds the config', () => {
    const qcontext = buildSignupQContext({
      params: { login: 'marc', csrf_token: 'csrf', foo: 'bar' },
      config: CONFIG,
    });
    expect(qcontext).toEqual({ login: 'marc', ...CONFIG });
  });

  test('the session token is used when the request has none', () => {
    const qcontext = buildSignupQContext({
      params: {},
      config: CONFIG,
      sessionToken: 'session-token',
    });
    expect(qcontext.token).toBe('session-token');
  });

  test('a request token wins over the session token', () => {
    const qcontext = buildSignupQContext({
      params: { token: 'request-token' },
      config: CONFIG,
      sessionToken: 'session-token',
    });
    expect(qcontext.token).toBe('request-token');
  });

  test('token information fills only missing keys', () => {
    const qcontext = buildSignupQContext({
      params: { token: 'tok', name: 'typed' },
      config: CONFIG,
      tokenInfo: { db: 'db', token: 'tok', name: 'partner', login: 'marc' },
    });
    expect(qcontext.name).toBe('typed');
    expect(qcontext.db).toBe('db');
    expect(qcontext.login).toBe('marc');
  });

  test('an invalid token adds the error and invalid_token', () => {
    const qcontext = buildSignupQContext({
      params: { token: 'bad' },
      config: CONFIG,
      tokenInfo: null,
    });
    expect(qcontext.error).toBe('Invalid signup token');
    expect(qcontext.invalid_token).toBe(true);
  });

  test('no token means no token error', () => {
    const qcontext = buildSignupQContext({ params: {}, config: CONFIG, tokenInfo: null });
    expect(qcontext).not.toHaveProperty('error');
    expect(qcontext).not.toHaveProperty('invalid_token');
  });
});

describe('prepareSignupFormValues (main.py:164-183)', () => {
  test('mismatched passwords are refused', () => {
    expect(
      prepareSignupFormValues({
        qcontext: { login: 'marc', password: 'a', confirm_password: 'b' },
      }),
    ).toEqual({ ok: false, message: 'Passwords do not match; please retype them.' });
  });

  test('the login is validated as an email only when asked', () => {
    const qcontext = { login: 'mario@example', password: 'a', confirm_password: 'a' };
    expect(prepareSignupFormValues({ qcontext, validateEmail: true })).toEqual({
      ok: false,
      message: 'Invalid email; please enter a valid email address.',
    });
    expect(prepareSignupFormValues({ qcontext, validateEmail: false }).ok).toBe(true);
  });

  test('the single email pattern is the Odoo one', () => {
    expect(SINGLE_EMAIL_RE.test('marc@example.com')).toBe(true);
    expect(SINGLE_EMAIL_RE.test('marc+tag@sub.example.co')).toBe(true);
    expect(SINGLE_EMAIL_RE.test('mario@example')).toBe(false);
    expect(SINGLE_EMAIL_RE.test('mario.example.com')).toBe(false);
  });

  test('a valid email passes on the signup page', () => {
    expect(
      prepareSignupFormValues({
        qcontext: { login: 'marc@example.com', name: 'Marc', password: 'a', confirm_password: 'a' },
        validateEmail: true,
      }),
    ).toEqual({
      ok: true,
      values: { login: 'marc@example.com', name: 'Marc', password: 'a' },
    });
  });

  test('the context language is kept only when installed', () => {
    const qcontext = { login: 'marc', password: 'a', confirm_password: 'a' };
    expect(
      okValues(
        prepareSignupFormValues({
          qcontext,
          installedLangCodes: ['en_US', 'fr_BE'],
          contextLang: 'fr_BE',
        }),
      ).lang,
    ).toBe('fr_BE');
    expect(
      okValues(
        prepareSignupFormValues({
          qcontext,
          installedLangCodes: ['en_US'],
          contextLang: 'fr_BE',
        }),
      ),
    ).not.toHaveProperty('lang');
  });

  test('the browser timezone is kept only when known', () => {
    const qcontext = { login: 'marc', password: 'a', confirm_password: 'a' };
    const allTimezones = ['Europe/Brussels', 'UTC'];
    expect(
      okValues(
        prepareSignupFormValues({ qcontext, browserTimezone: 'Europe/Brussels', allTimezones }),
      ).tz,
    ).toBe('Europe/Brussels');
    expect(
      okValues(
        prepareSignupFormValues({ qcontext, browserTimezone: 'Europe/Paris', allTimezones }),
      ),
    ).not.toHaveProperty('tz');
    expect(
      okValues(prepareSignupFormValues({ qcontext, browserTimezone: 'Not/AZone', allTimezones })),
    ).not.toHaveProperty('tz');
  });
});

describe('authPageGate (main.py:47-50, 103-106)', () => {
  test('a token or the feature opens the page', () => {
    expect(authPageGate({ hasToken: true, enabled: false })).toBe('allowed');
    expect(authPageGate({ hasToken: false, enabled: true })).toBe('allowed');
    expect(authPageGate({ hasToken: true, enabled: true })).toBe('allowed');
    expect(authPageGate({ hasToken: false, enabled: false })).toBe('not-found');
  });
});

describe('signupErrorOutcome (main.py:70-81)', () => {
  test('a UserError shows its message', () => {
    expect(
      signupErrorOutcome({ kind: 'user-error', message: 'boom', loginAlreadyRegistered: true }),
    ).toBe('boom');
  });

  test('a SignupError on a known login is the duplicate-email message', () => {
    expect(
      signupErrorOutcome({
        kind: 'signup-error',
        message: 'duplicate key',
        loginAlreadyRegistered: true,
      }),
    ).toBe('Another user is already registered using this email address.');
  });

  test('an assertion is handled like a SignupError', () => {
    expect(
      signupErrorOutcome({ kind: 'assertion', message: 'bad', loginAlreadyRegistered: false }),
    ).toBe('Could not create a new account.<br/>bad');
  });
});

describe('resetPasswordErrorOutcome (main.py:116-124)', () => {
  test('each error kind has its outcome', () => {
    expect(resetPasswordErrorOutcome({ kind: 'user-error', message: 'boom' })).toBe('boom');
    expect(resetPasswordErrorOutcome({ kind: 'signup-error', message: 'boom' })).toBe(
      'Could not reset your password',
    );
    expect(resetPasswordErrorOutcome({ kind: 'other', message: 'boom' })).toBe('boom');
  });
});

describe('signupEmailRedirect (main.py:82-86, 126-130)', () => {
  test('a known user redirects to the login page', () => {
    expect(signupEmailRedirect({ signupEmail: 'marc@example.com', user: { login: 'marc' } })).toBe(
      '/web/login?login=marc&redirect=%2Fweb',
    );
  });

  test('no signup_email or no user means no redirect', () => {
    expect(signupEmailRedirect({ signupEmail: null, user: { login: 'marc' } })).toBeNull();
    expect(signupEmailRedirect({ signupEmail: 'marc@example.com', user: null })).toBeNull();
  });
});

describe('resetPasswordPostPlan (main.py:105-112)', () => {
  test('a token resets through the signup path', () => {
    expect(resetPasswordPostPlan({ hasToken: true })).toEqual({ kind: 'signup' });
  });

  test('without a token a login is required', () => {
    expect(resetPasswordPostPlan({ hasToken: false })).toEqual({
      kind: 'error',
      message: 'No login provided.',
    });
    expect(resetPasswordPostPlan({ hasToken: false, login: 'marc' })).toEqual({
      kind: 'reset',
      login: 'marc',
    });
  });

  test('the success message depends on the token', () => {
    expect(resetPasswordSuccessMessage(true)).toBe('Your password has been reset successfully.');
    expect(resetPasswordSuccessMessage(false)).toBe(
      'Password reset instructions sent to your email address.',
    );
  });
});

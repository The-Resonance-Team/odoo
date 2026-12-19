import { describe, expect, test } from 'bun:test';

import { computeGmailUri, planGmailIapResponse, planOpenGmailUri } from '../index';

// Source: google_gmail_mixin.py:42-136. Expected URIs were produced with
// CPython json.dumps + urllib.parse.urlencode at the pinned checkout.

const BASE = 'https://example.com';
const CLIENT_ID = 'client-id.apps.googleusercontent.com';

describe('computeGmailUri (google_gmail_mixin.py:42-67)', () => {
  test('builds the Google authorization URI with the record state', () => {
    expect(
      computeGmailUri({
        clientId: CLIENT_ID,
        clientSecret: 'secret',
        baseUrl: BASE,
        model: 'ir.mail_server',
        id: 42,
        csrfToken: 'abc123',
      }),
    ).toBe(
      'https://accounts.google.com/o/oauth2/v2/auth?client_id=client-id.apps.googleusercontent.com&redirect_uri=https%3A%2F%2Fexample.com%2Fgoogle_gmail%2Fconfirm&response_type=code&scope=https%3A%2F%2Fmail.google.com%2F+https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fuserinfo.email&access_type=offline&prompt=consent&state=%7B%22model%22%3A+%22ir.mail_server%22%2C+%22id%22%3A+42%2C+%22csrf_token%22%3A+%22abc123%22%7D',
    );
  });

  test('a record without id stores false for id and CSRF token', () => {
    expect(
      computeGmailUri({
        clientId: CLIENT_ID,
        clientSecret: 'secret',
        baseUrl: BASE,
        model: 'ir.mail_server',
        id: 0,
        csrfToken: 'unused',
      }),
    ).toBe(
      'https://accounts.google.com/o/oauth2/v2/auth?client_id=client-id.apps.googleusercontent.com&redirect_uri=https%3A%2F%2Fexample.com%2Fgoogle_gmail%2Fconfirm&response_type=code&scope=https%3A%2F%2Fmail.google.com%2F+https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fuserinfo.email&access_type=offline&prompt=consent&state=%7B%22model%22%3A+%22ir.mail_server%22%2C+%22id%22%3A+false%2C+%22csrf_token%22%3A+false%7D',
    );
  });

  test('is null when the client id or secret is missing', () => {
    expect(
      computeGmailUri({
        clientId: CLIENT_ID,
        clientSecret: null,
        baseUrl: BASE,
        model: 'ir.mail_server',
        id: 42,
        csrfToken: 'abc123',
      }),
    ).toBeNull();
  });
});

describe('planOpenGmailUri (google_gmail_mixin.py:69-136)', () => {
  const base = {
    isAdmin: true,
    emailNormalized: 'admin@example.com',
    clientId: CLIENT_ID,
    clientSecret: 'secret',
    baseUrl: BASE,
    model: 'ir.mail_server',
    id: 42,
    csrfToken: 'abc123',
    enterprise: false,
    databaseUuid: 'uuid',
  };

  test('a non-admin is refused', () => {
    expect(planOpenGmailUri({ ...base, isAdmin: false })).toEqual({
      kind: 'error',
      code: 'access-denied',
      message: 'Only the administrator can link a Gmail mail server.',
    });
  });

  test('an invalid email is refused', () => {
    expect(planOpenGmailUri({ ...base, emailNormalized: false })).toEqual({
      kind: 'error',
      code: 'invalid-email',
      message: 'Please enter a valid email address.',
    });
  });

  test('configured credentials open the local authorization URI', () => {
    const plan = planOpenGmailUri(base);
    expect(plan.kind).toBe('redirect');
    if (plan.kind !== 'redirect') throw new Error('unreachable');
    expect(plan.action.type).toBe('ir.actions.act_url');
    expect(plan.action.target).toBe('self');
    expect(plan.action.url.startsWith('https://accounts.google.com/o/oauth2/v2/auth?')).toBe(true);
  });

  test('without credentials a community build asks for configuration', () => {
    expect(planOpenGmailUri({ ...base, clientId: null, clientSecret: null })).toEqual({
      kind: 'error',
      code: 'not-configured',
      message: 'Please configure your Gmail credentials.',
    });
  });

  test('without credentials an enterprise build prepares the IAP request', () => {
    expect(
      planOpenGmailUri({ ...base, clientId: null, clientSecret: null, enterprise: true }),
    ).toEqual({
      kind: 'iap-request',
      request: {
        url: 'https://gmail.api.odoo.com/api/mail_oauth/1/gmail',
        params: {
          db_uuid: 'uuid',
          callback_url:
            'https://example.com/google_gmail/iap_confirm?model=ir.mail_server&rec_id=42&csrf_token=abc123',
        },
        timeout: 5,
      },
    });
  });

  test('a configured IAP endpoint is honoured', () => {
    const plan = planOpenGmailUri({
      ...base,
      clientId: null,
      clientSecret: null,
      enterprise: true,
      iapEndpoint: 'https://iap.example.com',
    });
    if (plan.kind !== 'iap-request') throw new Error('expected an IAP request');
    expect(plan.request.url).toBe('https://iap.example.com/api/mail_oauth/1/gmail');
  });
});

describe('planGmailIapResponse (google_gmail_mixin.py:119-136)', () => {
  test('maps a known IAP error', () => {
    expect(planGmailIapResponse({ error: 'no_subscription' })).toEqual({
      kind: 'error',
      code: 'iap-error',
      message: "You don't have an active subscription",
    });
  });

  test('keeps an unknown IAP error', () => {
    expect(planGmailIapResponse({ error: 'weird' })).toEqual({
      kind: 'error',
      code: 'iap-error',
      message: 'weird',
    });
  });

  test('a missing URL asks for configuration', () => {
    expect(planGmailIapResponse({})).toEqual({
      kind: 'error',
      code: 'not-configured',
      message: 'Please configure your Gmail credentials.',
    });
  });

  test('a returned URL is opened in the browser', () => {
    expect(planGmailIapResponse({ url: 'https://accounts.google.com/auth' })).toEqual({
      kind: 'redirect',
      action: {
        type: 'ir.actions.act_url',
        url: 'https://accounts.google.com/auth',
        target: 'self',
      },
    });
  });
});

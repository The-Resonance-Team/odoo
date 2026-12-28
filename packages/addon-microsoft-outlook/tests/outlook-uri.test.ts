import { describe, expect, test } from 'bun:test';

import { computeOutlookUri, planOpenOutlookUri, planOutlookIapResponse } from '../index';

// Source: microsoft_outlook_mixin.py:43-137.

const BASE = 'https://example.com';
const ENDPOINT = 'https://login.microsoftonline.com/common/oauth2/v2.0/';

describe('computeOutlookUri (microsoft_outlook_mixin.py:43-76)', () => {
  test('builds the Microsoft authorization URI with the record state and scope', () => {
    const uri = computeOutlookUri({
      clientId: 'cid',
      clientSecret: 'secret',
      microsoftEndpoint: ENDPOINT,
      baseUrl: BASE,
      model: 'ir.mail_server',
      id: 42,
      csrfToken: 'abc123',
      outlookScope: 'https://outlook.office.com/SMTP.Send',
    });
    expect(uri).not.toBeNull();
    expect(uri!.startsWith('https://login.microsoftonline.com/common/oauth2/v2.0/authorize?')).toBe(
      true,
    );
    expect(uri).toContain('client_id=cid');
    expect(uri).toContain('response_type=code');
    expect(uri).toContain('redirect_uri=https%3A%2F%2Fexample.com%2Fmicrosoft_outlook%2Fconfirm');
    expect(uri).toContain('response_mode=query');
    expect(uri).toContain(
      'scope=openid+email+offline_access+https%3A%2F%2Foutlook.office.com%2FUser.read+https%3A%2F%2Foutlook.office.com%2FSMTP.Send',
    );
    expect(uri).toContain(
      'state=%7B%22model%22%3A+%22ir.mail_server%22%2C+%22id%22%3A+42%2C+%22csrf_token%22%3A+%22abc123%22%7D',
    );
  });

  test('is null when the client id or secret is missing', () => {
    expect(
      computeOutlookUri({
        clientId: 'cid',
        clientSecret: null,
        microsoftEndpoint: ENDPOINT,
        baseUrl: BASE,
        model: 'ir.mail_server',
        id: 42,
        csrfToken: 'abc',
        outlookScope: 'x',
      }),
    ).toBeNull();
    expect(
      computeOutlookUri({
        clientId: null,
        clientSecret: 's',
        microsoftEndpoint: ENDPOINT,
        baseUrl: BASE,
        model: 'ir.mail_server',
        id: 42,
        csrfToken: 'abc',
        outlookScope: 'x',
      }),
    ).toBeNull();
  });
});

describe('planOpenOutlookUri (microsoft_outlook_mixin.py:77-137)', () => {
  const base = {
    isAdmin: true,
    emailNormalized: 'admin@example.com',
    clientId: 'cid',
    clientSecret: 'secret',
    microsoftEndpoint: ENDPOINT,
    baseUrl: BASE,
    model: 'ir.mail_server',
    id: 42,
    csrfToken: 'abc123',
    outlookScope: 'https://outlook.office.com/SMTP.Send',
    enterprise: false,
    databaseUuid: 'uuid',
  };

  test('a non-admin is refused', () => {
    expect(planOpenOutlookUri({ ...base, isAdmin: false })).toEqual({
      kind: 'error',
      code: 'access-denied',
      message: 'Only the administrator can link an Outlook mail server.',
    });
  });

  test('an invalid email is refused', () => {
    expect(planOpenOutlookUri({ ...base, emailNormalized: false })).toEqual({
      kind: 'error',
      code: 'invalid-email',
      message: 'Please enter a valid email address.',
    });
  });

  test('configured credentials open the local authorization URI', () => {
    const plan = planOpenOutlookUri(base);
    expect(plan.kind).toBe('redirect');
    if (plan.kind !== 'redirect') throw new Error('unreachable');
    expect(plan.action.type).toBe('ir.actions.act_url');
    expect(plan.action.target).toBe('self');
    expect(plan.action.url).toContain('/authorize?');
  });

  test('without credentials a community build asks for configuration', () => {
    expect(planOpenOutlookUri({ ...base, clientId: null, clientSecret: null })).toEqual({
      kind: 'error',
      code: 'not-configured',
      message: 'Please configure your Outlook credentials.',
    });
  });

  test('without credentials an enterprise build prepares the IAP request', () => {
    expect(
      planOpenOutlookUri({ ...base, clientId: null, clientSecret: null, enterprise: true }),
    ).toEqual({
      kind: 'iap-request',
      request: {
        url: 'https://outlook.api.odoo.com/api/mail_oauth/1/outlook',
        params: {
          db_uuid: 'uuid',
          callback_url:
            'https://example.com/microsoft_outlook/iap_confirm?model=ir.mail_server&rec_id=42&csrf_token=abc123',
        },
        timeout: 5,
      },
    });
  });

  test('a configured IAP endpoint is honoured', () => {
    const plan = planOpenOutlookUri({
      ...base,
      clientId: null,
      clientSecret: null,
      enterprise: true,
      iapEndpoint: 'https://iap.example.com',
    });
    if (plan.kind !== 'iap-request') throw new Error('expected IAP');
    expect(plan.request.url).toBe('https://iap.example.com/api/mail_oauth/1/outlook');
  });
});

describe('planOutlookIapResponse (microsoft_outlook_mixin.py:121-137)', () => {
  test('maps a known IAP error', () => {
    expect(planOutlookIapResponse({ error: 'no_subscription' })).toEqual({
      kind: 'error',
      code: 'iap-error',
      message: "You don't have an active subscription",
    });
  });
  test('keeps an unknown IAP error', () => {
    expect(planOutlookIapResponse({ error: 'weird' })).toEqual({
      kind: 'error',
      code: 'iap-error',
      message: 'weird',
    });
  });
  test('a missing URL asks for configuration', () => {
    expect(planOutlookIapResponse({})).toEqual({
      kind: 'error',
      code: 'not-configured',
      message: 'Please configure your Outlook credentials.',
    });
  });
  test('a returned URL is opened in the browser', () => {
    expect(planOutlookIapResponse({ url: 'https://login.microsoftonline.com/auth' })).toEqual({
      kind: 'redirect',
      action: {
        type: 'ir.actions.act_url',
        url: 'https://login.microsoftonline.com/auth',
        target: 'self',
      },
    });
  });
});

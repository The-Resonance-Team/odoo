import { describe, expect, test } from 'bun:test';

import {
  checkProxyUserExists,
  computeIapParams,
  computePrivateKeyName,
  computeProxyUserValues,
  createUserUrl,
  DEMO_CONFIG_PARAMETER,
  DEMO_CONFIG_PARAMETER_VALUE,
  demoRegistrationResponse,
  readRenewedToken,
  registrationErrorMessage,
  renewTokenUrl,
  USER_ALREADY_EXISTS_MESSAGE,
  USER_ALREADY_EXISTS_ON_SERVER_MESSAGE,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_edi_proxy_client/models/account_edi_proxy_user.py
// and __init__.py.

describe('demo configuration (__init__.py:5-6)', () => {
  test('the post_init_hook writes the demo parameter', () => {
    expect(DEMO_CONFIG_PARAMETER).toBe('account_edi_proxy_client.demo');
    expect(DEMO_CONFIG_PARAMETER_VALUE).toBe('demo');
  });
});

describe('computeIapParams (account_edi_proxy_user.py:158-167)', () => {
  test('the five params in Odoo order', () => {
    const params = computeIapParams({
      dbuuid: 'uuid-1',
      companyId: 7,
      ediIdentification: 'VN123',
      publicKey: 'PEM',
      proxyType: 'peppol',
    });
    expect(params).toEqual({
      dbuuid: 'uuid-1',
      company_id: 7,
      edi_identification: 'VN123',
      public_key: 'PEM',
      proxy_type: 'peppol',
    });
    expect(Object.keys(params)).toEqual([
      'dbuuid',
      'company_id',
      'edi_identification',
      'public_key',
      'proxy_type',
    ]);
  });
});

describe('registration values (account_edi_proxy_user.py:169-215)', () => {
  test('the private key name embeds type, mode and company', () => {
    expect(computePrivateKeyName('peppol', 'demo', 7)).toBe('peppol_demo_7.key');
    expect(computePrivateKeyName('pdp', 'prod', 12)).toBe('pdp_prod_12.key');
  });

  test('demo registration is simulated', () => {
    expect(demoRegistrationResponse(7, 'peppol')).toEqual({
      id_client: 'demo7peppol',
      refresh_token: 'demo',
    });
    expect(demoRegistrationResponse(12, 'pdp')).toEqual({
      id_client: 'demo12pdp',
      refresh_token: 'demo',
    });
  });

  test('an existing user for the same company, type and mode is refused', () => {
    expect(checkProxyUserExists(0)).toBeNull();
    expect(checkProxyUserExists(2)).toBe(USER_ALREADY_EXISTS_MESSAGE);
  });

  test('the known server duplicate message is replaced, others are kept', () => {
    expect(registrationErrorMessage(USER_ALREADY_EXISTS_MESSAGE)).toBe(
      USER_ALREADY_EXISTS_ON_SERVER_MESSAGE,
    );
    expect(
      registrationErrorMessage('A user already exists with theses credentials on our server.'),
    ).toBe('A user already exists with theses credentials on our server.');
    expect(registrationErrorMessage('other error')).toBe('other error');
    expect(registrationErrorMessage(false)).toBeNull();
    expect(registrationErrorMessage(undefined)).toBeNull();
  });

  test('create values come from the response and the caller data', () => {
    expect(
      computeProxyUserValues({
        companyId: 7,
        proxyType: 'peppol',
        ediMode: 'demo',
        ediIdentification: 'VN123',
        privateKeyId: 3,
        response: { id_client: 'demo7peppol', refresh_token: 'demo' },
      }),
    ).toEqual({
      id_client: 'demo7peppol',
      company_id: 7,
      proxy_type: 'peppol',
      edi_mode: 'demo',
      edi_identification: 'VN123',
      private_key_id: 3,
      refresh_token: 'demo',
    });
  });

  test('the proxy endpoints', () => {
    expect(createUserUrl('https://proxy')).toBe('https://proxy/iap/account_edi/2/create_user');
    expect(renewTokenUrl('https://proxy')).toBe('https://proxy/iap/account_edi/1/renew_token');
  });
});

describe('readRenewedToken (account_edi_proxy_user.py:217-234)', () => {
  test('the refresh token is read and an error is surfaced', () => {
    expect(readRenewedToken({ refresh_token: 'new' })).toEqual({
      refreshToken: 'new',
      error: null,
    });
    expect(readRenewedToken({ refresh_token: 'new', error: 'dup' })).toEqual({
      refreshToken: 'new',
      error: 'dup',
    });
  });

  test('a missing refresh token is a hard error like the Odoo KeyError', () => {
    expect(() => readRenewedToken({ error: 'dup' })).toThrow("'refresh_token'");
  });
});

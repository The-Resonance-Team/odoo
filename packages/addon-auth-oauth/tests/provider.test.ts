import { describe, expect, test } from 'bun:test';

import {
  missingProviderFields,
  normalizeProviderConfig,
  OAUTH_PROVIDER_DEFAULTS,
  OAUTH_PROVIDER_REQUIRED_FIELDS,
  planProviderClientIdInit,
  providerOrderKey,
} from '../index';

// Odoo 20 source: odoo-old/addons/auth_oauth/models/auth_oauth.py:6-23 and
// ir_config_parameter.py:10-17.

describe('provider defaults (auth_oauth.py:16-23)', () => {
  test('are the declared field defaults', () => {
    expect(OAUTH_PROVIDER_DEFAULTS).toEqual({
      scope: 'openid profile email',
      icon: 'login',
      cssClass: 'oi oi-fw text-primary',
      sequence: 10,
    });
  });

  test('normalize applies them only where unset', () => {
    expect(normalizeProviderConfig({})).toEqual({
      scope: 'openid profile email',
      icon: 'login',
      cssClass: 'oi oi-fw text-primary',
      sequence: 10,
    });
    expect(normalizeProviderConfig({ scope: '', icon: null }).scope).toBe('');
    expect(normalizeProviderConfig({ scope: '', icon: null }).icon).toBe('login');
    expect(normalizeProviderConfig({ sequence: 3 }).sequence).toBe(3);
  });
});

describe('required fields (auth_oauth.py:13-22)', () => {
  test('the four required fields are name, endpoints and body', () => {
    expect(OAUTH_PROVIDER_REQUIRED_FIELDS).toEqual([
      'name',
      'authEndpoint',
      'validationEndpoint',
      'body',
    ]);
  });

  test('missing and empty values are reported in declaration order', () => {
    expect(missingProviderFields({})).toEqual([
      'name',
      'authEndpoint',
      'validationEndpoint',
      'body',
    ]);
    expect(
      missingProviderFields({
        name: 'Google',
        authEndpoint: '',
        validationEndpoint: 'https://example.com/userinfo',
        body: 'Sign in',
      }),
    ).toEqual(['authEndpoint']);
  });

  test('a complete provider has no missing field', () => {
    expect(
      missingProviderFields({
        name: 'Google',
        authEndpoint: 'https://example.com/auth',
        validationEndpoint: 'https://example.com/userinfo',
        body: 'Sign in',
      }),
    ).toEqual([]);
  });
});

describe('provider order (auth_oauth.py:11)', () => {
  test('sorts by sequence then name', () => {
    expect(providerOrderKey({ sequence: 5, name: 'b' })).toEqual([5, 'b']);
    expect(providerOrderKey({})).toEqual([10, '']);
  });
});

describe('planProviderClientIdInit (ir_config_parameter.py:10-17)', () => {
  test('a forced init writes the database uuid as client id', () => {
    expect(
      planProviderClientIdInit({
        force: true,
        providerExists: true,
        databaseUuid: 'uuid-1',
      }),
    ).toEqual({ clientId: 'uuid-1' });
  });

  test('no force or no provider means no write', () => {
    expect(
      planProviderClientIdInit({
        force: false,
        providerExists: true,
        databaseUuid: 'uuid-1',
      }),
    ).toBeNull();
    expect(
      planProviderClientIdInit({
        force: true,
        providerExists: false,
        databaseUuid: 'uuid-1',
      }),
    ).toBeNull();
  });

  test('an empty uuid is still written', () => {
    expect(
      planProviderClientIdInit({
        force: true,
        providerExists: true,
        databaseUuid: '',
      }),
    ).toEqual({ clientId: '' });
  });
});

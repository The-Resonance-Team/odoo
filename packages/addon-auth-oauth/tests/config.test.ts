import { describe, expect, test } from 'bun:test';

import { oauthGoogleSettingsValues, oauthSigninUri, planOAuthGoogleSettingsWrite } from '../index';

// Odoo 20 source:
// odoo-old/addons/auth_oauth/models/res_config_settings.py:10-36

describe('oauthSigninUri (res_config_settings.py:10-12)', () => {
  test('appends the signin path to the base url', () => {
    expect(oauthSigninUri('https://example.com')).toBe('https://example.com/auth_oauth/signin');
    expect(oauthSigninUri('http://localhost:8069')).toBe('http://localhost:8069/auth_oauth/signin');
  });
});

describe('oauthGoogleSettingsValues (res_config_settings.py:18-27)', () => {
  test('no Google provider contributes nothing', () => {
    expect(oauthGoogleSettingsValues(null, 'https://example.com')).toEqual({});
  });

  test('the provider fills the three settings fields', () => {
    expect(
      oauthGoogleSettingsValues({ enabled: true, clientId: 'client-1' }, 'https://example.com'),
    ).toEqual({
      auth_oauth_google_enabled: true,
      auth_oauth_google_client_id: 'client-1',
      server_uri_google: 'https://example.com/auth_oauth/signin',
    });
  });

  test('an unset client id stays null and enabled is boolean', () => {
    expect(oauthGoogleSettingsValues({ clientId: null }, 'https://example.com')).toEqual({
      auth_oauth_google_enabled: false,
      auth_oauth_google_client_id: null,
      server_uri_google: 'https://example.com/auth_oauth/signin',
    });
  });
});

describe('planOAuthGoogleSettingsWrite (res_config_settings.py:29-36)', () => {
  test('writes the enabled flag and client id to the Google provider', () => {
    expect(planOAuthGoogleSettingsWrite(true, { enabled: true, clientId: 'c' })).toEqual({
      enabled: true,
      client_id: 'c',
    });
  });

  test('nothing is written without the provider', () => {
    expect(planOAuthGoogleSettingsWrite(false, { enabled: true, clientId: 'c' })).toBeNull();
  });

  test('unset values write false and null', () => {
    expect(planOAuthGoogleSettingsWrite(true, {})).toEqual({
      enabled: false,
      client_id: null,
    });
  });
});

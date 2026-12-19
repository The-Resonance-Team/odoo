import { describe, expect, test } from 'bun:test';

import {
  GOOGLE_ACCOUNT_INFO_FIELD,
  GOOGLE_SERVICE_ACCOUNT_KEY_FIELD,
  computeGoogleAccountInfo,
  getGoogleSettingsValues,
} from '../index';

// Odoo 20 source: cloud_storage_google/models/res_config_settings.py:42-53.

describe('computeGoogleAccountInfo (res_config_settings.py:49-53)', () => {
  test('decodes the uploaded key file as UTF-8', () => {
    const accountInfo = '{"type": "service_account", "private_key": "test-key"}';
    expect(computeGoogleAccountInfo(new TextEncoder().encode(accountInfo))).toBe(accountInfo);
  });

  test('no key is false', () => {
    expect(computeGoogleAccountInfo(null)).toBe(false);
    expect(computeGoogleAccountInfo(undefined)).toBe(false);
    expect(computeGoogleAccountInfo(new Uint8Array())).toBe(false);
  });
});

describe('getGoogleSettingsValues (res_config_settings.py:42-47)', () => {
  test('a stored account info becomes the raw bytes of the key file', () => {
    const accountInfo = '{"type": "service_account"}';
    expect(getGoogleSettingsValues(accountInfo)).toEqual({
      [GOOGLE_SERVICE_ACCOUNT_KEY_FIELD]: new TextEncoder().encode(accountInfo),
    });
    expect(GOOGLE_SERVICE_ACCOUNT_KEY_FIELD).toBe('cloud_storage_google_service_account_key');
    expect(GOOGLE_ACCOUNT_INFO_FIELD).toBe('cloud_storage_google_account_info');
  });

  test('no stored account info adds nothing', () => {
    expect(getGoogleSettingsValues('')).toEqual({});
    expect(getGoogleSettingsValues(null)).toEqual({});
  });
});

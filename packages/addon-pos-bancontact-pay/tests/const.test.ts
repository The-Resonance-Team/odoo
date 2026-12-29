import { describe, expect, test } from 'bun:test';

import {
  API_URLS,
  DEFAULT_BANCONTACT_USAGE,
  IAT_KEY,
  ISS_KEY,
  ISS_VALUE,
  JTI_KEY,
  JWKS_TTL_HOURS,
  LOG_PREFIX,
  MAX_SKEW_SECONDS,
  PATH_KEY,
  PAYMENT_PROVIDER,
  PAYMENT_PROVIDER_LABEL,
  SUB_KEY,
  SUPPORTED_CURRENCIES,
  WEBHOOK_FINAL_STATUSES,
  getExternalQrProviderSelection,
  getPosDataFields,
} from '../index';

describe('pos_bancontact_pay constants (Odoo const.py / pos_payment_method.py)', () => {
  test('API URLs match Odoo', () => {
    expect(API_URLS.production.merchant).toBe('https://merchant.api.bancontact.net');
    expect(API_URLS.production.jwks).toBe('https://jwks.bancontact.net');
    expect(API_URLS.production.qrcode).toBe('https://qrcodegenerator.api.bancontact.net/qrcode');
    expect(API_URLS.preprod.merchant).toBe('https://merchant.api.preprod.bancontact.net');
    expect(API_URLS.preprod.jwks).toBe('https://jwks.preprod.bancontact.net');
    expect(API_URLS.preprod.qrcode).toBe(
      'https://qrcodegenerator.api.preprod.bancontact.net/qrcode',
    );
  });

  test('supported currencies and provider identity', () => {
    expect(SUPPORTED_CURRENCIES).toEqual(['EUR']);
    expect(PAYMENT_PROVIDER).toBe('bancontact_pay');
    expect(PAYMENT_PROVIDER_LABEL).toBe('Bancontact Pay');
    expect(DEFAULT_BANCONTACT_USAGE).toBe('display');
  });

  test('JWS constants', () => {
    expect(ISS_KEY).toBe('https://payconiq.com/iss');
    expect(ISS_VALUE).toBe('Payconiq');
    expect(IAT_KEY).toBe('https://payconiq.com/iat');
    expect(JTI_KEY).toBe('https://payconiq.com/jti');
    expect(PATH_KEY).toBe('https://payconiq.com/path');
    expect(SUB_KEY).toBe('https://payconiq.com/sub');
    expect(JWKS_TTL_HOURS).toBe(12);
    expect(MAX_SKEW_SECONDS).toBe(60);
    expect(LOG_PREFIX).toBe('[BANCONTACT]');
  });

  test('webhook statuses and pos data fields', () => {
    expect(WEBHOOK_FINAL_STATUSES).toEqual([
      'SUCCEEDED',
      'AUTHORIZATION_FAILED',
      'FAILED',
      'EXPIRED',
      'CANCELLED',
    ]);
    expect(getExternalQrProviderSelection([])).toEqual([['bancontact_pay', 'Bancontact Pay']]);
    expect(getPosDataFields(['name'])).toEqual(['name', 'bancontact_usage']);
  });
});

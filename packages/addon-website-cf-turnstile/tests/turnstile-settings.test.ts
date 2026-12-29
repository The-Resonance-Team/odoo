import { describe, expect, test } from 'bun:test';

import {
  TURNSTILE_NEUTRALIZED_PARAMS,
  TURNSTILE_SECRET_KEY_PARAM,
  TURNSTILE_SETTING_FIELDS,
  TURNSTILE_SITE_KEY_PARAM,
  TURNSTILE_SITE_KEY_SESSION_KEY,
  neutralizeTurnstileParameters,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_cf_turnstile
//   models/res_config_settings.py:9-10, data/neutralize.sql:1-4 and the
//   session key of models/ir_http.py:21-23.

describe('Turnstile settings', () => {
  test('the two fields mirror res.config.settings', () => {
    expect(TURNSTILE_SETTING_FIELDS).toEqual([
      {
        name: 'turnstile_site_key',
        string: 'CF Site Key',
        configParameter: 'cf.turnstile_site_key',
        groups: 'base.group_system',
      },
      {
        name: 'turnstile_secret_key',
        string: 'CF Secret Key',
        configParameter: 'cf.turnstile_secret_key',
        groups: 'base.group_system',
      },
    ]);
  });

  test('the config parameter and session keys are the Odoo strings', () => {
    expect(TURNSTILE_SITE_KEY_PARAM).toBe('cf.turnstile_site_key');
    expect(TURNSTILE_SECRET_KEY_PARAM).toBe('cf.turnstile_secret_key');
    expect(TURNSTILE_SITE_KEY_SESSION_KEY).toBe('turnstile_site_key');
  });
});

describe('neutralizeTurnstileParameters', () => {
  test('the two Turnstile keys are blanked and other parameters are kept', () => {
    expect(
      neutralizeTurnstileParameters({
        'cf.turnstile_site_key': 'site',
        'cf.turnstile_secret_key': 'secret',
        'web.base.url': 'https://example.test',
      }),
    ).toEqual({
      'cf.turnstile_site_key': '',
      'cf.turnstile_secret_key': '',
      'web.base.url': 'https://example.test',
    });
  });

  test('absent keys are not created, as the SQL only updates existing rows', () => {
    expect(neutralizeTurnstileParameters({ 'web.base.url': 'x' })).toEqual({
      'web.base.url': 'x',
    });
  });

  test('the neutralized key list is the SQL key list', () => {
    expect(TURNSTILE_NEUTRALIZED_PARAMS).toEqual([
      'cf.turnstile_site_key',
      'cf.turnstile_secret_key',
    ]);
  });
});

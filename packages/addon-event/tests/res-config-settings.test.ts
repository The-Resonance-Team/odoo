import { describe, expect, test } from 'bun:test';

import {
  checkGoogleMapsStaticApiSecret,
  computeMapsStaticApiKey,
  computeMapsStaticApiSecret,
  defaultUseGoogleMapsStaticApi,
  onchangeModuleWebsiteEventTrack,
} from '../index';

// Odoo 20 source: odoo-old/addons/event/models/res_config_settings.py
// (pinned 67611077d3ee)
//   _default_use_google_maps_static_api :13-17
//   _compute_maps_static_api_key       :34-39
//   _compute_maps_static_api_secret    :41-46
//   _onchange_module_website_event_track:48-56
//   _check_google_maps_static_api_secret:58-64
// No Odoo test covers these settings helpers.

describe('Google Maps static API settings (res_config_settings.py:13-64)', () => {
  test('enabled only when both key and secret are set', () => {
    expect(defaultUseGoogleMapsStaticApi({ apiKey: 'key', apiSecret: 'secret' })).toBe(true);
    expect(defaultUseGoogleMapsStaticApi({ apiKey: 'key', apiSecret: null })).toBe(false);
    expect(defaultUseGoogleMapsStaticApi({ apiKey: null, apiSecret: 'secret' })).toBe(false);
  });

  test('disabling clears key and secret, enabling keeps them', () => {
    expect(computeMapsStaticApiKey({ useGoogleMapsStaticApi: false, apiKey: 'key' })).toBe('');
    expect(computeMapsStaticApiKey({ useGoogleMapsStaticApi: true, apiKey: 'key' })).toBe('key');
    expect(computeMapsStaticApiSecret({ useGoogleMapsStaticApi: false, apiSecret: 'secret' })).toBe(
      '',
    );
    expect(computeMapsStaticApiSecret({ useGoogleMapsStaticApi: true, apiSecret: 'secret' })).toBe(
      'secret',
    );
  });

  test('disabling tracks disables live and quiz', () => {
    expect(
      onchangeModuleWebsiteEventTrack({
        moduleWebsiteEventTrack: false,
        moduleWebsiteEventTrackLive: true,
        moduleWebsiteEventTrackQuiz: true,
      }),
    ).toEqual({ moduleWebsiteEventTrackLive: false, moduleWebsiteEventTrackQuiz: false });
    expect(
      onchangeModuleWebsiteEventTrack({
        moduleWebsiteEventTrack: true,
        moduleWebsiteEventTrackLive: true,
        moduleWebsiteEventTrackQuiz: false,
      }),
    ).toEqual({ moduleWebsiteEventTrackLive: true, moduleWebsiteEventTrackQuiz: false });
  });

  test('the secret must be base64', () => {
    expect(checkGoogleMapsStaticApiSecret(null)).toBeNull();
    expect(checkGoogleMapsStaticApiSecret('dGVzdC1zZWNyZXQ=')).toBeNull();
    expect(checkGoogleMapsStaticApiSecret('YWJj')).toBeNull();
    expect(checkGoogleMapsStaticApiSecret('abc')).toBe('Please enter a valid base64 secret');
  });
});

// Pure ports of the event res.config.settings Google Maps helpers.
// Source: odoo-old/addons/event/models/res_config_settings.py (pinned
// 67611077d3ee)
//   _default_use_google_maps_static_api :13-17
//   _compute_maps_static_api_key       :34-39
//   _compute_maps_static_api_secret    :41-46
//   _onchange_module_website_event_track:48-56
//   _check_google_maps_static_api_secret:58-64
// The config parameters, create/write and the UserError stay in the caller.

import { urlsafeB64Decode } from './base64';

export interface GoogleMapsCredentials {
  readonly apiKey: string | null;
  readonly apiSecret: string | null;
}

/** `_default_use_google_maps_static_api` (res_config_settings.py:13-17): both set. */
export function defaultUseGoogleMapsStaticApi(input: GoogleMapsCredentials): boolean {
  return Boolean(input.apiKey && input.apiSecret);
}

export interface MapsStaticApiKeyInput {
  readonly useGoogleMapsStaticApi: boolean;
  readonly apiKey: string | null;
}

/**
 * `_compute_maps_static_api_key` (res_config_settings.py:34-39): disabling
 * the API clears the key, enabling keeps the current value.
 */
export function computeMapsStaticApiKey(input: MapsStaticApiKeyInput): string | null {
  return input.useGoogleMapsStaticApi ? input.apiKey : '';
}

export interface MapsStaticApiSecretInput {
  readonly useGoogleMapsStaticApi: boolean;
  readonly apiSecret: string | null;
}

/** `_compute_maps_static_api_secret` (res_config_settings.py:41-46). */
export function computeMapsStaticApiSecret(input: MapsStaticApiSecretInput): string | null {
  return input.useGoogleMapsStaticApi ? input.apiSecret : '';
}

export interface WebsiteEventTrackInput {
  readonly moduleWebsiteEventTrack: boolean;
  readonly moduleWebsiteEventTrackLive: boolean;
  readonly moduleWebsiteEventTrackQuiz: boolean;
}

export interface WebsiteEventTrackValues {
  readonly moduleWebsiteEventTrackLive: boolean;
  readonly moduleWebsiteEventTrackQuiz: boolean;
}

/**
 * `_onchange_module_website_event_track` (res_config_settings.py:48-56):
 * disabling tracks also disables the live and quiz submodules.
 */
export function onchangeModuleWebsiteEventTrack(
  input: WebsiteEventTrackInput,
): WebsiteEventTrackValues {
  if (!input.moduleWebsiteEventTrack) {
    return {
      moduleWebsiteEventTrackLive: false,
      moduleWebsiteEventTrackQuiz: false,
    };
  }
  return {
    moduleWebsiteEventTrackLive: input.moduleWebsiteEventTrackLive,
    moduleWebsiteEventTrackQuiz: input.moduleWebsiteEventTrackQuiz,
  };
}

/**
 * `_check_google_maps_static_api_secret` (res_config_settings.py:58-64):
 * the ValidationError message when the secret is not valid base64url, else
 * null. Odoo raises a UserError with this message.
 */
export function checkGoogleMapsStaticApiSecret(secret: string | null): string | null {
  if (!secret) {
    return null;
  }
  if (!urlsafeB64Decode(secret)) {
    return 'Please enter a valid base64 secret';
  }
  return null;
}

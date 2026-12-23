// IAP VIES client decisions: endpoint, credentials, request payloads and the
// response status.
//
// Source: odoo-old/addons/l10n_eu_account_vies/models/res_partner.py
// (Odoo 20 @ 67611077d3ee). The HTTP call, the fresh cursor and hash signing
// stay with the caller.

import type { ViesStatus } from './status';

/** `_get_iap_vies_endpoint` production endpoint (res_partner.py:100). */
export const VIES_IAP_PROD_ENDPOINT = 'https://vies.api.odoo.com';
/** `_get_iap_vies_endpoint` test endpoint (res_partner.py:100). */
export const VIES_IAP_TEST_ENDPOINT = 'https://vies.test.odoo.com';
/** The validity call path (res_partner.py:114). */
export const VIES_CHECK_VALIDITY_PATH = '/api/vies/1/check_validity';
/** The update call path (res_partner.py:155). */
export const VIES_CHECK_UPDATE_PATH = '/api/vies/1/check_update';
/** The webhook path the token is issued for (res_partner.py:120, controllers/webhook.py:11). */
export const VIES_WEBHOOK_PATH = '/l10n_eu_account_vies/1/webhook_update_vies';
/** Neutralized credentials, ignored by IAP (res_partner.py:75). */
export const VIES_DUMMY_IDENTIFIER = 'dummy_identifier';
export const VIES_DUMMY_TOKEN = 'dummy_token';
/** `ir.config_parameter` keys (res_partner.py:78-79, :102, :117). */
export const VIES_CLIENT_IDENTIFIER_KEY = 'iap_vies.client_identifier';
export const VIES_CLIENT_TOKEN_KEY = 'iap_vies.client_token';
export const VIES_ENDPOINT_KEY = 'iap_vies.endpoint';
export const VIES_DATABASE_UUID_KEY = 'database.uuid';
/** The `UserError` text for a configured endpoint outside the two known ones (res_partner.py:104). */
export const VIES_INVALID_ENDPOINT = 'Invalid IAP VIES endpoint';

export interface IapViesCredentials {
  identifier: string;
  token: string;
  /** Store both in `ir.config_parameter` when true. */
  persist: boolean;
}

export interface IapViesCredentialsInput {
  /** The `vies_iap_check_update` cron exists (`env.ref(..., raise_if_not_found=False)`). */
  cronExists: boolean;
  /** `tools.config['test_enable'] or modules.module.current_test`. */
  testMode: boolean;
  /** `iap_vies.client_identifier` read before the fresh cursor. */
  identifier: string | null;
  /** `iap_vies.client_token` read before the fresh cursor. */
  token: string | null;
  /** Re-read inside the fresh cursor, modelling the concurrent-call recheck (res_partner.py:83-88). */
  reread?: () => { identifier: string | null; token: string | null };
  generateIdentifier: () => string;
  generateToken: () => string;
}

/**
 * `_get_iap_vies_credentials` (res_partner.py:60-96): no cron or a test run
 * returns the neutralized dummy pair; existing values are reused; otherwise
 * new values are generated and must be stored. Empty strings count as absent,
 * like Odoo's truthiness check.
 */
export function planIapViesCredentials(input: IapViesCredentialsInput): IapViesCredentials {
  if (!input.cronExists || input.testMode) {
    return { identifier: VIES_DUMMY_IDENTIFIER, token: VIES_DUMMY_TOKEN, persist: false };
  }
  if (input.identifier && input.token) {
    return { identifier: input.identifier, token: input.token, persist: false };
  }
  const reread = input.reread?.() ?? { identifier: input.identifier, token: input.token };
  if (reread.identifier && reread.token) {
    return { identifier: reread.identifier, token: reread.token, persist: false };
  }
  return { identifier: input.generateIdentifier(), token: input.generateToken(), persist: true };
}

export interface IapViesEndpointInput {
  /** `env.ref('base.module_l10n_eu_account_vies').demo`. */
  demo: boolean;
  /** `iap_vies.endpoint`, or null when the parameter does not exist. */
  configuredEndpoint: string | null;
}

/**
 * `_get_iap_vies_endpoint` (res_partner.py:98-105): the configured endpoint
 * wins, else demo databases use the test endpoint and others the production
 * one. An endpoint outside the two known values raises Odoo's UserError; this
 * port throws an Error with the same untranslated text. Odoo's `get_str`
 * default applies only to a missing parameter, so an empty configured value
 * is invalid, not a fallback.
 */
export function resolveIapViesEndpoint(input: IapViesEndpointInput): string {
  const defaultEndpoint = input.demo ? VIES_IAP_TEST_ENDPOINT : VIES_IAP_PROD_ENDPOINT;
  const endpoint = input.configuredEndpoint === null ? defaultEndpoint : input.configuredEndpoint;
  if (endpoint !== VIES_IAP_PROD_ENDPOINT && endpoint !== VIES_IAP_TEST_ENDPOINT) {
    throw new Error(VIES_INVALID_ENDPOINT);
  }
  return endpoint;
}

export interface ViesValidityPayloadInput {
  vat: string;
  /** `database.uuid`. */
  databaseUuid: string;
  clientIdentifier: string;
  clientToken: string;
  /** `self.get_base_url()`. */
  baseUrl: string;
  /** `hash_sign(env, 'vies_check', vat, expiration_hours=24 * 7)`. */
  webhookToken: string;
}

/**
 * `_check_vies_validity_iap` request data (res_partner.py:112-125): the six
 * form values, with the webhook URL built by concatenation exactly as Odoo
 * does.
 */
export function buildViesValidityPayload(input: ViesValidityPayloadInput): Record<string, string> {
  return {
    vat: input.vat,
    db_uuid: input.databaseUuid,
    client_identifier: input.clientIdentifier,
    client_token: input.clientToken,
    webhook_url: `${input.baseUrl}${VIES_WEBHOOK_PATH}`,
    webhook_token: input.webhookToken,
  };
}

export interface ViesUpdatePayloadInput {
  databaseUuid: string;
  clientIdentifier: string;
  clientToken: string;
}

/** `_check_vies_update_iap` request data (res_partner.py:153-162). */
export function buildViesUpdatePayload(input: ViesUpdatePayloadInput): Record<string, string> {
  return {
    db_uuid: input.databaseUuid,
    client_identifier: input.clientIdentifier,
    client_token: input.clientToken,
  };
}

/**
 * `_check_vies_validity_iap` response handling (res_partner.py:126-134): a
 * missing or falsy status is `fault`; otherwise the status is returned as is.
 * A request exception is the caller's `fault` as well.
 */
export function viesCheckStatus(response: { status?: ViesStatus | null } | null): ViesStatus {
  return response?.status ? response.status : 'fault';
}

/**
 * `_check_vies_update_iap` response (res_partner.py:150-167): the JSON object
 * mapping VAT to status, or an empty object when the request failed. The IAP
 * contract is an object; Odoo does not validate the JSON shape.
 */
export function viesUpdateStatuses(
  response: Readonly<Record<string, ViesStatus>> | null,
): Record<string, ViesStatus> {
  return response ? { ...response } : {};
}

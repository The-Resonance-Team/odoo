// Pure ports of the proxy-user registration and token-renewal values.
// Source: odoo-old/addons/account_edi_proxy_client/models/account_edi_proxy_user.py
// (pinned 67611077d3ee)
//   _get_iap_params     :158-167
//   _register_proxy_user :169-215
//   _renew_token        :217-234
// and __init__.py's post_init_hook (demo config parameter).
//
// Key generation, search_count, HTTP and create() are the caller's.

import type { EdiMode } from './proxy-user';

/** The demo parameter written by _create_demo_config_param (__init__.py:5-6). */
export const DEMO_CONFIG_PARAMETER = 'account_edi_proxy_client.demo';
export const DEMO_CONFIG_PARAMETER_VALUE = 'demo';

/** Duplicate proxy user for the same company, type and mode (account_edi_proxy_user.py:190). */
export const USER_ALREADY_EXISTS_MESSAGE = 'A user already exists with this identification.';

/** The server's duplicate-identification answer (account_edi_proxy_user.py:204). */
export const USER_ALREADY_EXISTS_ON_SERVER_MESSAGE =
  'A user already exists with theses credentials on our server. Please check your information.';

/** Registration endpoint of _register_proxy_user (account_edi_proxy_user.py:196). */
export function createUserUrl(serverUrl: string): string {
  return serverUrl + '/iap/account_edi/2/create_user';
}

/** Renewal endpoint of _renew_token (account_edi_proxy_user.py:228). */
export function renewTokenUrl(serverUrl: string): string {
  return serverUrl + '/iap/account_edi/1/renew_token';
}

export interface IapParamsInput {
  readonly dbuuid: string;
  readonly companyId: number;
  readonly ediIdentification: string;
  readonly publicKey: string;
  readonly proxyType: string;
}

/** The create_user params, in Odoo's order (account_edi_proxy_user.py:161-167). */
export interface IapParams {
  readonly dbuuid: string;
  readonly company_id: number;
  readonly edi_identification: string;
  readonly public_key: string;
  readonly proxy_type: string;
}

/**
 * _get_iap_params (account_edi_proxy_user.py:158-167): the database uuid,
 * company id, proxy identification, PEM public key and proxy type. The uuid
 * and the public key bytes are caller-supplied.
 */
export function computeIapParams({
  dbuuid,
  companyId,
  ediIdentification,
  publicKey,
  proxyType,
}: IapParamsInput): IapParams {
  return {
    dbuuid,
    company_id: companyId,
    edi_identification: ediIdentification,
    public_key: publicKey,
    proxy_type: proxyType,
  };
}

/** The generated key name (account_edi_proxy_user.py:176-178). */
export function computePrivateKeyName(
  proxyType: string,
  ediMode: EdiMode,
  companyId: number,
): string {
  return proxyType + '_' + ediMode + '_' + companyId + '.key';
}

export interface ProxyRegistrationResponse {
  readonly id_client: string;
  readonly refresh_token: string;
}

/**
 * The simulated demo registration (account_edi_proxy_user.py:180-182):
 * id_client 'demo<company id><proxy type>' and refresh token 'demo'.
 */
export function demoRegistrationResponse(
  companyId: number,
  proxyType: string,
): ProxyRegistrationResponse {
  return { id_client: 'demo' + companyId + proxyType, refresh_token: 'demo' };
}

/**
 * The existing-user guard (account_edi_proxy_user.py:185-190): a non-zero
 * search count raises this UserError message.
 */
export function checkProxyUserExists(existingCount: number): string | null {
  return existingCount ? USER_ALREADY_EXISTS_MESSAGE : null;
}

/**
 * The registration error branch (account_edi_proxy_user.py:200-205): the
 * known server message is replaced by the clearer text (Peppol sends no
 * error code), any other error is raised as-is. A falsy error raises nothing.
 */
export function registrationErrorMessage(error: string | false | null | undefined): string | null {
  if (!error) return null;
  if (error === USER_ALREADY_EXISTS_MESSAGE) return USER_ALREADY_EXISTS_ON_SERVER_MESSAGE;
  return error;
}

export interface ProxyUserValuesInput {
  readonly companyId: number;
  readonly proxyType: string;
  readonly ediMode: EdiMode;
  readonly ediIdentification: string;
  readonly privateKeyId: number;
  readonly response: ProxyRegistrationResponse;
}

/** The create() values of _register_proxy_user (account_edi_proxy_user.py:207-215). */
export interface ProxyUserValues {
  readonly id_client: string;
  readonly company_id: number;
  readonly proxy_type: string;
  readonly edi_mode: EdiMode;
  readonly edi_identification: string;
  readonly private_key_id: number;
  readonly refresh_token: string;
}

/** _register_proxy_user's create values (account_edi_proxy_user.py:207-215). */
export function computeProxyUserValues({
  companyId,
  proxyType,
  ediMode,
  ediIdentification,
  privateKeyId,
  response,
}: ProxyUserValuesInput): ProxyUserValues {
  return {
    id_client: response.id_client,
    company_id: companyId,
    proxy_type: proxyType,
    edi_mode: ediMode,
    edi_identification: ediIdentification,
    private_key_id: privateKeyId,
    refresh_token: response.refresh_token,
  };
}

export interface RenewedToken {
  readonly refreshToken: string;
  /** The result's 'error' value when present (logged by Odoo), else null. */
  readonly error: unknown;
}

/**
 * The response read of _renew_token (account_edi_proxy_user.py:228-234): a
 * result carrying 'error' is logged by Odoo but its refresh token is stored
 * anyway. The lock, HTTP call and write are the caller's.
 */
export function readRenewedToken(result: Record<string, unknown>): RenewedToken {
  const error = 'error' in result ? result.error : null;
  const refreshToken = result.refresh_token;
  if (typeof refreshToken !== 'string') {
    throw new Error("renew token response has no 'refresh_token'");
  }
  return { refreshToken, error };
}

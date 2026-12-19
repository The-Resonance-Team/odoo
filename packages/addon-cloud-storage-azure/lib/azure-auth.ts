// Pure port of the Azure authentication requests and their responses.
// Source: odoo-old/addons/cloud_storage_azure/utils/cloud_storage_azure_utils.py
//   get_user_delegation_key :331-415 (token request, delegation key request,
//                                  response classification and XML parsing)
// The requests.post calls and the requests.exceptions.ConnectionError are the
// caller's; this module only describes the requests and classifies what came
// back.
import { X_MS_VERSION, type UserDelegationKey, createUserDelegationKey } from './sas-token';
import { formatUtcDatetime } from './python';

/** The configuration the token request reads (ir_attachment.py:46-53). */
export interface AzureAuthConfiguration {
  readonly tenantId: string;
  readonly clientId: string;
  readonly clientSecret: string;
  readonly accountName: string;
}

/** A form-encoded POST, as `requests.post(url, data=...)` sends it. */
export interface FormRequestDescriptor {
  readonly method: 'POST';
  readonly url: string;
  readonly form: Readonly<Record<string, string>>;
}

/** An XML POST, as `requests.post(url, data=..., headers=...)` sends it. */
export interface XmlRequestDescriptor {
  readonly method: 'POST';
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
}

/** The two requests `get_user_delegation_key` performs (utils:355-388). */
export interface UserDelegationKeyRequests {
  readonly token: FormRequestDescriptor;
  readonly key: XmlRequestDescriptor;
}

/**
 * `get_user_delegation_key` (utils:331-415) request construction: the OAuth
 * 2.0 client credentials token request (utils:355-363) and the storage
 * service user delegation key request (utils:376-388).
 */
export function buildUserDelegationKeyRequests(
  configuration: AzureAuthConfiguration,
  keyStartTime: Date,
  keyExpiryTime: Date,
): UserDelegationKeyRequests {
  return {
    token: {
      method: 'POST',
      url: `https://login.microsoftonline.com/${configuration.tenantId}/oauth2/v2.0/token`,
      form: {
        client_id: configuration.clientId,
        client_secret: configuration.clientSecret,
        scope: `https://${configuration.accountName}.blob.core.windows.net/.default`,
        grant_type: 'client_credentials',
      },
    },
    key: {
      method: 'POST',
      url: `https://${configuration.accountName}.blob.core.windows.net/?restype=service&comp=userdelegationkey`,
      headers: {
        Authorization: 'Bearer <access token>',
        'x-ms-version': X_MS_VERSION,
        'Content-Type': 'application/xml',
      },
      body:
        "<?xml version='1.0' encoding='utf-8'?>\n" +
        `    <KeyInfo><Start>${formatUtcDatetime(keyStartTime)}</Start>` +
        `<Expiry>${formatUtcDatetime(keyExpiryTime)}</Expiry></KeyInfo>`,
    },
  };
}

/** A classified response: the value, or the exception Odoo would raise. */
export type AzureAuthResponse<T> =
  | { readonly kind: 'ok'; readonly value: T }
  | { readonly kind: 'client-authentication-error'; readonly message: string }
  | { readonly kind: 'validation-error'; readonly message: string };

/**
 * The access token response handling (utils:364-373): 401 and 403 are a
 * `ClientAuthenticationError`, any other non-200 is a ValidationError, and a
 * 200 parses the JSON body. Both errors carry the response content.
 */
export function classifyAccessTokenResponse(input: {
  readonly statusCode: number;
  readonly content: string;
}): AzureAuthResponse<string> {
  const message = `Failed to get access token: ${input.content}`;
  if (input.statusCode === 401 || input.statusCode === 403) {
    return { kind: 'client-authentication-error', message };
  }
  if (input.statusCode !== 200) {
    return { kind: 'validation-error', message };
  }
  return {
    kind: 'ok',
    value: (JSON.parse(input.content) as { access_token: string }).access_token,
  };
}

/**
 * The user delegation key response handling (utils:390-410): a connection
 * error is a ValidationError about the account name, 401 and 403 are a
 * `ClientAuthenticationError`, any other non-200 is a ValidationError, and a
 * 200 parses the XML key. Both errors carry the response content.
 */
export function classifyUserDelegationKeyResponse(input: {
  readonly statusCode: number;
  readonly content: string;
  readonly connectionError?: boolean;
}): AzureAuthResponse<UserDelegationKey> {
  if (input.connectionError) {
    return {
      kind: 'validation-error',
      message: 'Failed to get user delegation key: the account name may be incorrect',
    };
  }
  const message = `Failed to get user delegation key: ${input.content}`;
  if (input.statusCode === 401 || input.statusCode === 403) {
    return { kind: 'client-authentication-error', message };
  }
  if (input.statusCode !== 200) {
    return { kind: 'validation-error', message };
  }
  return { kind: 'ok', value: parseUserDelegationKeyXml(input.content) };
}

/**
 * `etree.fromstring(...).findtext(...)` (utils:402-410) for the key XML:
 * each known field is read from its element. Entity references are not
 * decoded, which the Azure values (ids, dates, base64) do not need.
 */
export function parseUserDelegationKeyXml(xml: string): UserDelegationKey {
  const findText = (tag: string): string | null => {
    const match = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(xml);
    return match ? match[1] : null;
  };
  return createUserDelegationKey({
    signedOid: findText('SignedOid'),
    signedTid: findText('SignedTid'),
    signedStart: findText('SignedStart'),
    signedExpiry: findText('SignedExpiry'),
    signedService: findText('SignedService'),
    signedVersion: findText('SignedVersion'),
    value: findText('Value'),
  });
}

/** What `get_cloud_storage_azure_user_delegation_key` caches after a call (ir_attachment.py:45-58). */
export type DelegationKeyFetchOutcome =
  | 'success'
  | 'client-authentication-error'
  | 'validation-error';

/** The cache updates after a fetch (ir_attachment.py:54-58): only a success or an auth error is cached. */
export interface DelegationKeyCacheUpdate {
  readonly cacheKey: boolean;
  readonly cacheError: boolean;
}

export function planDelegationKeyCacheUpdate(
  outcome: DelegationKeyFetchOutcome,
): DelegationKeyCacheUpdate {
  return {
    cacheKey: outcome === 'success',
    cacheError: outcome === 'client-authentication-error',
  };
}

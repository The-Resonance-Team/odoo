// The Outlook OAuth authorization URI and the decisions around opening it.
// Source: odoo-old/addons/microsoft_outlook/models/microsoft_outlook_mixin.py:43-137.

import {
  DEFAULT_OUTLOOK_IAP_ENDPOINT,
  OUTLOOK_COMMON_SCOPE_PREFIX,
  OUTLOOK_CONFIRM_PATH,
  OUTLOOK_IAP_AUTHORIZE_PATH,
  OUTLOOK_IAP_CONFIRM_PATH,
  OUTLOOK_TOKEN_REQUEST_TIMEOUT,
} from './constants';
import { getIapErrorMessage } from './iap-errors';
import { pythonJsonDumps } from './python-values';
import { urlEncode, urlJoin } from './urls';

export interface OutlookUriInput {
  readonly clientId: string | null;
  readonly clientSecret: string | null;
  readonly microsoftEndpoint: string;
  readonly baseUrl: string;
  readonly model: string;
  readonly id: number | null;
  readonly csrfToken: string | null;
  readonly outlookScope: string;
}

/**
 * _compute_outlook_uri for one record (microsoft_outlook_mixin.py:43-76): null
 * when the client id or secret is missing, otherwise the Microsoft
 * authorization URL whose state carries the model, the record id and the CSRF
 * token. `get_base_url` and `_get_microsoft_endpoint` are caller-supplied.
 */
export function computeOutlookUri(input: OutlookUriInput): string | null {
  if (!input.clientId || !input.clientSecret) return null;
  const query = urlEncode({
    client_id: input.clientId,
    response_type: 'code',
    redirect_uri: urlJoin(input.baseUrl, OUTLOOK_CONFIRM_PATH),
    response_mode: 'query',
    scope: `${OUTLOOK_COMMON_SCOPE_PREFIX} ${input.outlookScope}`,
    state: pythonJsonDumps({
      model: input.model,
      id: input.id ?? 0,
      csrf_token: input.csrfToken ?? '',
    }),
  });
  return urlJoin(input.microsoftEndpoint, `authorize?${query}`);
}

export interface OutlookUrlAction {
  readonly type: 'ir.actions.act_url';
  readonly url: string;
  readonly target: 'self';
}

export type OutlookAuthErrorCode = 'access-denied' | 'invalid-email' | 'not-configured';

export interface OutlookAuthError {
  readonly kind: 'error';
  readonly code: OutlookAuthErrorCode;
  readonly message: string;
}

export interface OutlookIapAuthorizeRequest {
  readonly url: string;
  readonly params: Readonly<Record<string, string>>;
  readonly timeout: number;
}

export type OutlookOpenUriPlan =
  | { readonly kind: 'redirect'; readonly action: OutlookUrlAction }
  | { readonly kind: 'iap-request'; readonly request: OutlookIapAuthorizeRequest }
  | OutlookAuthError;

export interface OutlookOpenUriInput {
  readonly isAdmin: boolean;
  /** tools.email_normalize(record[record._email_field]); normalization itself is Odoo core. */
  readonly emailNormalized: string | null | false;
  readonly clientId: string | null;
  readonly clientSecret: string | null;
  readonly microsoftEndpoint: string;
  readonly baseUrl: string;
  readonly model: string;
  readonly id: number;
  readonly csrfToken: string;
  readonly outlookScope: string;
  /** release.version_info[-1] == 'e' (microsoft_outlook_mixin.py:94). */
  readonly enterprise: boolean;
  readonly iapEndpoint?: string | null;
  readonly databaseUuid: string;
}

function notConfigured(): OutlookAuthError {
  return {
    kind: 'error',
    code: 'not-configured',
    message: 'Please configure your Outlook credentials.',
  };
}

/**
 * open_microsoft_outlook_uri decisions (microsoft_outlook_mixin.py:77-137):
 * the admin and email guards, then either the local authorize URI or an IAP
 * request description (the HTTP GET is the caller's). Odoo raises AccessError
 * or UserError; the port returns an error variant with the same message.
 */
export function planOpenOutlookUri(input: OutlookOpenUriInput): OutlookOpenUriPlan {
  if (!input.isAdmin) {
    return {
      kind: 'error',
      code: 'access-denied',
      message: 'Only the administrator can link an Outlook mail server.',
    };
  }
  if (!input.emailNormalized) {
    return {
      kind: 'error',
      code: 'invalid-email',
      message: 'Please enter a valid email address.',
    };
  }
  if (input.clientId && input.clientSecret) {
    const uri = computeOutlookUri({
      clientId: input.clientId,
      clientSecret: input.clientSecret,
      microsoftEndpoint: input.microsoftEndpoint,
      baseUrl: input.baseUrl,
      model: input.model,
      id: input.id,
      csrfToken: input.csrfToken,
      outlookScope: input.outlookScope,
    });
    if (!uri) return notConfigured();
    return { kind: 'redirect', action: { type: 'ir.actions.act_url', url: uri, target: 'self' } };
  }
  if (!input.enterprise) return notConfigured();
  const callbackParams = urlEncode({
    model: input.model,
    rec_id: input.id,
    csrf_token: input.csrfToken,
  });
  return {
    kind: 'iap-request',
    request: {
      url: urlJoin(input.iapEndpoint || DEFAULT_OUTLOOK_IAP_ENDPOINT, OUTLOOK_IAP_AUTHORIZE_PATH),
      params: {
        db_uuid: input.databaseUuid,
        callback_url: urlJoin(input.baseUrl, `${OUTLOOK_IAP_CONFIRM_PATH}?${callbackParams}`),
      },
      timeout: OUTLOOK_TOKEN_REQUEST_TIMEOUT,
    },
  };
}

export interface OutlookIapAuthorizeResponse {
  readonly url?: string | null;
  readonly error?: string | null;
}

export type OutlookIapResponsePlan =
  | { readonly kind: 'redirect'; readonly action: OutlookUrlAction }
  | {
      readonly kind: 'error';
      readonly code: 'iap-error' | 'not-configured';
      readonly message: string;
    };

/**
 * The rest of open_microsoft_outlook_uri after the IAP GET
 * (microsoft_outlook_mixin.py:121-137): an IAP error is mapped through
 * get_iap_error_message, a missing URL raises the configuration UserError,
 * otherwise the returned URL is opened.
 */
export function planOutlookIapResponse(
  response: OutlookIapAuthorizeResponse,
): OutlookIapResponsePlan {
  if ('error' in response && response.error !== undefined) {
    return {
      kind: 'error',
      code: 'iap-error',
      message: response.error === null ? 'None' : getIapErrorMessage(response.error),
    };
  }
  if (!response.url) {
    return {
      kind: 'error',
      code: 'not-configured',
      message: 'Please configure your Outlook credentials.',
    };
  }
  return {
    kind: 'redirect',
    action: { type: 'ir.actions.act_url', url: response.url, target: 'self' },
  };
}

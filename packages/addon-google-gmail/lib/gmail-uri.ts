// The Gmail OAuth authorization URI and the decisions around opening it.
// Source: odoo-old/addons/google_gmail/models/google_gmail_mixin.py:42-136.

import {
  DATABASE_UUID_PARAM,
  DEFAULT_GMAIL_IAP_ENDPOINT,
  GMAIL_AUTHORIZE_ENDPOINT,
  GMAIL_CONFIRM_PATH,
  GMAIL_IAP_AUTHORIZE_PATH,
  GMAIL_IAP_CONFIRM_PATH,
  GMAIL_SERVICE_SCOPE,
  GMAIL_TOKEN_REQUEST_TIMEOUT,
} from './constants';
import { getIapErrorMessage } from './iap-errors';
import { pythonJsonDumps } from './python-values';
import { urlEncode, urlJoin } from './urls';

export interface GmailUriInput {
  readonly clientId: string | null;
  readonly clientSecret: string | null;
  readonly baseUrl: string;
  readonly model: string;
  readonly id: number | null;
  readonly csrfToken: string | null;
  readonly serviceScope?: string;
}

/**
 * _compute_gmail_uri for one record (google_gmail_mixin.py:42-67): null when
 * the client id or secret is missing, otherwise the Google authorization URL
 * whose state carries the model, the record id (or false) and the CSRF token
 * (or false). `get_base_url` is caller-supplied.
 */
export function computeGmailUri(input: GmailUriInput): string | null {
  if (!input.clientId || !input.clientSecret) return null;
  const state = pythonJsonDumps({
    model: input.model,
    id: input.id || false,
    csrf_token: input.id ? (input.csrfToken ?? false) : false,
  });
  const query = urlEncode({
    client_id: input.clientId,
    redirect_uri: urlJoin(input.baseUrl, GMAIL_CONFIRM_PATH),
    response_type: 'code',
    scope: input.serviceScope ?? GMAIL_SERVICE_SCOPE,
    access_type: 'offline',
    prompt: 'consent',
    state,
  });
  return `${GMAIL_AUTHORIZE_ENDPOINT}?${query}`;
}

export interface GmailUrlAction {
  readonly type: 'ir.actions.act_url';
  readonly url: string;
  readonly target: 'self';
}

export type GmailAuthErrorCode = 'access-denied' | 'invalid-email' | 'not-configured';

export interface GmailAuthError {
  readonly kind: 'error';
  readonly code: GmailAuthErrorCode;
  readonly message: string;
}

export interface GmailIapAuthorizeRequest {
  readonly url: string;
  readonly params: Readonly<Record<string, string>>;
  readonly timeout: number;
}

export type GmailOpenUriPlan =
  | { readonly kind: 'redirect'; readonly action: GmailUrlAction }
  | { readonly kind: 'iap-request'; readonly request: GmailIapAuthorizeRequest }
  | GmailAuthError;

export interface GmailOpenUriInput {
  readonly isAdmin: boolean;
  /** tools.email_normalize(record[record._email_field]); normalization itself is Odoo core. */
  readonly emailNormalized: string | null | false;
  readonly clientId: string | null;
  readonly clientSecret: string | null;
  readonly baseUrl: string;
  readonly model: string;
  readonly id: number;
  readonly csrfToken: string;
  /** release.version_info[-1] == 'e' (google_gmail_mixin.py:91). */
  readonly enterprise: boolean;
  readonly iapEndpoint?: string | null;
  readonly databaseUuid: string;
}

function notConfigured(): GmailAuthError {
  return {
    kind: 'error',
    code: 'not-configured',
    message: 'Please configure your Gmail credentials.',
  };
}

/**
 * open_google_gmail_uri decisions (google_gmail_mixin.py:69-136): the admin
 * and email guards, then either the local authorize URI or an IAP request
 * description (the HTTP GET is the caller's). Odoo raises AccessError or
 * UserError; the port returns an error variant with the same message.
 */
export function planOpenGmailUri(input: GmailOpenUriInput): GmailOpenUriPlan {
  if (!input.isAdmin) {
    return {
      kind: 'error',
      code: 'access-denied',
      message: 'Only the administrator can link a Gmail mail server.',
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
    const uri = computeGmailUri({
      clientId: input.clientId,
      clientSecret: input.clientSecret,
      baseUrl: input.baseUrl,
      model: input.model,
      id: input.id,
      csrfToken: input.csrfToken,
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
      url: urlJoin(input.iapEndpoint || DEFAULT_GMAIL_IAP_ENDPOINT, GMAIL_IAP_AUTHORIZE_PATH),
      params: {
        db_uuid: input.databaseUuid,
        callback_url: urlJoin(input.baseUrl, `${GMAIL_IAP_CONFIRM_PATH}?${callbackParams}`),
      },
      timeout: GMAIL_TOKEN_REQUEST_TIMEOUT,
    },
  };
}

export interface GmailIapAuthorizeResponse {
  readonly url?: string | null;
  readonly error?: string | null;
}

export type GmailIapResponsePlan =
  | { readonly kind: 'redirect'; readonly action: GmailUrlAction }
  | {
      readonly kind: 'error';
      readonly code: 'iap-error' | 'not-configured';
      readonly message: string;
    };

/**
 * The rest of open_google_gmail_uri after the IAP GET (google_gmail_mixin.py:119-136):
 * an IAP error is mapped through get_iap_error_message, a missing URL raises
 * the configuration UserError, otherwise the returned URL is opened.
 */
export function planGmailIapResponse(response: GmailIapAuthorizeResponse): GmailIapResponsePlan {
  if ('error' in response) {
    return {
      kind: 'error',
      code: 'iap-error',
      message:
        response.error === null || response.error === undefined
          ? 'None'
          : getIapErrorMessage(response.error),
    };
  }
  if (!response.url) {
    return {
      kind: 'error',
      code: 'not-configured',
      message: 'Please configure your Gmail credentials.',
    };
  }
  return {
    kind: 'redirect',
    action: { type: 'ir.actions.act_url', url: response.url, target: 'self' },
  };
}

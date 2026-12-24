// Public entry point: pure ports of Odoo 20 microsoft_account. Implementation
// lives in lib/ and is private (packages/README.md). HTTP, ir.config_parameter,
// cursors, the res.users write and the controller route are not ported;
// docs/diff/microsoft_account.md maps every method to its status.

export type { MicrosoftAuthState } from './lib/microsoft-auth';
export {
  buildUrlWithParams,
  computeAuthCallbackRedirect,
  computeMicrosoftRedirectUri,
  decodeAuthState,
  isInvalidAuthCallback,
  resolveMicrosoftBaseUrl,
} from './lib/microsoft-auth';

export type {
  MicrosoftAuthorizeState,
  MicrosoftFormRequest,
  MicrosoftRefreshTokenResult,
  MicrosoftRequestMethod,
  MicrosoftTokenExchangeResult,
  MicrosoftTokenPayload,
} from './lib/microsoft-service';
export {
  CALENDAR_SCOPE,
  DEFAULT_MICROSOFT_AUTH_ENDPOINT,
  DEFAULT_MICROSOFT_GRAPH_ENDPOINT,
  DEFAULT_MICROSOFT_TOKEN_ENDPOINT,
  MICROSOFT_REQUEST_TIMEOUT_SECONDS,
  MICROSOFT_TOKEN_EXCHANGE_ERROR_MESSAGE,
  RESOURCE_NOT_FOUND_STATUSES,
  buildAuthorizeUri,
  classifyMicrosoftRequestMethod,
  computeAuthorizeParams,
  computeAuthorizeState,
  computeMicrosoftClientIdKey,
  computeMicrosoftClientSecretKey,
  computeMicrosoftResponsePayload,
  computeRefreshTokenRequest,
  computeTokenExchangeRequest,
  encodeAuthorizeState,
  isAllowedMicrosoftRequestUrl,
  isResourceNotFoundStatus,
  parseRefreshTokenResponse,
  parseTokenExchangeResponse,
  resolveAuthEndpoint,
  resolveTokenEndpoint,
} from './lib/microsoft-service';

export { computeAskTime, parseMicrosoftDateHeader } from './lib/microsoft-date';

export { computeMicrosoftTokenValidity } from './lib/res-users';

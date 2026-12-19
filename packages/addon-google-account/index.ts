// Public entry point: pure ports of Odoo 20 google_account behavior
// (google.service configuration and authorize-URI helpers, the request guards
// of _do_request, token-response parsing and the OAuth callback URL decisions
// of the GoogleAuth controller). Implementation lives in lib/ and is private
// (packages/README.md). Network calls, ORM/config-parameter reads, token
// storage, HTTP redirects and the success hook are not ported;
// docs/diff/google-account.md maps every method to ported, gap or out of scope.

export {
  GOOGLE_API_BASE_URL,
  GOOGLE_AUTH_ENDPOINT,
  GOOGLE_REQUEST_TIMEOUT,
  GOOGLE_TOKEN_ENDPOINT,
  buildAuthorizeUri,
  getClientId,
  getClientSecret,
  googleConfigKey,
} from './lib/google-service';
export type { AuthorizeUriParams, GoogleConfigKind } from './lib/google-service';

export {
  ALLOWED_GOOGLE_REQUEST_HOSTS,
  classifyRequestMethod,
  interpretGoogleHttpError,
  interpretGoogleResponse,
  isAllowedGoogleRequestUrl,
  parseGoogleResponseDate,
  redactParamsForLog,
  unsupportedMethodMessage,
} from './lib/google-request';
export type { GoogleHttpErrorDecision, RequestMethodKind } from './lib/google-request';

export {
  TOKEN_GENERATION_ERROR_MESSAGE,
  parseRefreshTokenResponse,
  parseTokenResponse,
} from './lib/google-tokens';
export type { GoogleRefreshTokenResult, GoogleTokenResult } from './lib/google-tokens';

export {
  GOOGLE_SETTINGS_FIELD,
  OAUTH_CALLBACK_PATH,
  buildOauthErrorUrl,
  buildOauthRedirectUri,
  buildOauthSuccessUrl,
  buildOauthUnknownErrorUrl,
  isOauthCallbackRejected,
  parseOauthState,
  planTokenStorage,
} from './lib/oauth-callback';
export type { OauthState, TokenStoragePlan } from './lib/oauth-callback';

export {
  buildUrlWithParams,
  getUrlHost,
  splitUrl,
  unparseUrl,
  urlDecodeQuery,
  urlEncode,
} from './lib/url';
export type { QueryParam, UrlParts } from './lib/url';

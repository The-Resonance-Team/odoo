// Public entry point: pure ports of Odoo 20 auth_oauth behavior.
// Implementation lives in lib/ and is private (packages/README.md). The HTTP
// requests, ORM reads and writes, controllers and views are not ported;
// docs/diff/auth-oauth.md maps every method to ported, gap or out of scope.

export type {
  OAuthProviderConfig,
  OAuthProviderRequiredField,
  NormalizedOAuthProviderConfig,
} from './lib/provider';
export {
  missingProviderFields,
  normalizeProviderConfig,
  OAUTH_PROVIDER_DEFAULTS,
  OAUTH_PROVIDER_REQUIRED_FIELDS,
  planProviderClientIdInit,
  providerOrderKey,
} from './lib/provider';
export type { ProviderClientIdInitInput } from './lib/provider';

export type {
  GoogleOAuthProvider,
  OAuthGoogleSettingsValues,
  OAuthGoogleSettingsWrite,
} from './lib/config';
export {
  oauthGoogleSettingsValues,
  oauthSigninUri,
  planOAuthGoogleSettingsWrite,
} from './lib/config';

export { urlEncode, urlQuotePlus, urlUnquotePlus } from './lib/url';

export type {
  OAuthState,
  OAuthStateInput,
  OAuthStateParse,
  OAuthStatePayload,
  OeaState,
  SigninRedirectState,
} from './lib/state';
export {
  buildOAuthState,
  buildOeaState,
  cleanOAuthContext,
  normalizeOAuthRedirect,
  parseOAuthState,
  resolveOeaDatabase,
  resolveSigninRedirect,
  serializeOAuthState,
} from './lib/state';

export type { AuthLinkOptions, AuthLinkProvider } from './lib/link';
export { buildProviderAuthLink, enabledProviders } from './lib/link';

export type { NormalizedUserInfo, UserInfo } from './lib/userinfo';
export {
  mergeUserInfo,
  MISSING_SUBJECT_IDENTITY,
  normalizeUserInfo,
  OAUTH_SUBJECT_KEYS,
  userInfoError,
} from './lib/userinfo';

export type {
  OAuthRpcRequestInput,
  OAuthRpcRequestPlan,
  OAuthRpcResponseInput,
  WwwAuthenticateChallenge,
} from './lib/rpc';
export {
  AUTHORIZATION_HEADER_PARAM,
  interpretOAuthRpcResponse,
  parseWwwAuthenticate,
  planOAuthRpcRequest,
} from './lib/rpc';

export type {
  AuthOAuthResult,
  AuthOAuthResultInput,
  GenerateSignupValuesInput,
  OAuthCredential,
  OAuthCredentialContext,
  OAuthCredentialDecision,
  OAuthSigninParams,
  OAuthSigninPlan,
  PlanOAuthSigninInput,
  SignupValidation,
  SignupValues,
} from './lib/signin';
export {
  accessTokenFromParams,
  checkOAuthTokenCredential,
  generateSignupValues,
  planOAuthSignin,
  resolveAuthOAuthResult,
} from './lib/signin';

export type { HasOAuthAccessTokenInput } from './lib/access';
export {
  canRemoveOAuthAccessToken,
  computeHasOAuthAccessToken,
  REMOVE_OAUTH_ACCESS_TOKEN_ERROR,
  sessionTokenFields,
} from './lib/access';

export type { LoginRedirectInput, OAuthCredentialValues, SigninErrorKind } from './lib/login';
export {
  adjustLoginRedirect,
  buildOAuthCredential,
  loginRedirectTarget,
  oauthLoginErrorMessage,
  resolveSignupTimezone,
  signinErrorUrl,
} from './lib/login';

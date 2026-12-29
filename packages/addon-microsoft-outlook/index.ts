// Public entry point: pure ports of Odoo 20 microsoft_outlook behavior (Outlook
// OAuth URI and callback state, token refresh decisions, XOAUTH2 SASL strings,
// mail/fetchmail server Outlook onchanges and constraints, res.users setup
// values and IAP error messages). Implementation lives in lib/ and is private
// (packages/README.md). HTTP calls, ORM reads/writes, cron and the views are
// not ported; docs/diff/microsoft_outlook.md maps every method to ported, gap or
// out of scope.

export {
  DATABASE_UUID_PARAM,
  DEFAULT_OUTLOOK_IAP_ENDPOINT,
  OUTLOOK_CLIENT_ID_PARAM,
  OUTLOOK_CLIENT_SECRET_PARAM,
  OUTLOOK_COMMON_SCOPE_PREFIX,
  OUTLOOK_CONFIRM_PATH,
  OUTLOOK_CSRF_SCOPE,
  OUTLOOK_DEFAULT_ENDPOINT,
  OUTLOOK_ENDPOINT_PARAM,
  OUTLOOK_IAP_ACCESS_TOKEN_PATH,
  OUTLOOK_IAP_AUTHORIZE_PATH,
  OUTLOOK_IAP_CONFIRM_PATH,
  OUTLOOK_IAP_CONTACT_ERROR,
  OUTLOOK_IAP_ENDPOINT_PARAM,
  OUTLOOK_IMAP_HOST,
  OUTLOOK_IMAP_PORT,
  OUTLOOK_IMAP_SCOPE,
  OUTLOOK_PERSONAL_LIMIT_MINUTES_DEFAULT,
  OUTLOOK_PERSONAL_SMTP_HOST,
  OUTLOOK_SMTP_HOST,
  OUTLOOK_SMTP_PORT,
  OUTLOOK_SMTP_SCOPE,
  OUTLOOK_TOKEN_FETCH_ERROR,
  OUTLOOK_TOKEN_REQUEST_TIMEOUT,
  OUTLOOK_TOKEN_VALIDITY_THRESHOLD,
} from './lib/constants';

export {
  pythonJsonDumps,
  pythonJsonString,
  pythonRepr,
  pythonReprString,
  pythonStr,
  pythonTuple,
} from './lib/python-values';
export type { PythonJsonValue, PythonReprValue, PythonScalar } from './lib/python-values';

export { quotePlus, splitUrl, unparseUrl, unquote, urlEncode, urlJoin } from './lib/urls';
export type { QueryEntries, QueryValue, UrlParts } from './lib/urls';

export { IAP_ERROR_MESSAGES, getIapErrorMessage } from './lib/iap-errors';

export { buildOutlookCsrfMessage, computeOutlookCsrfToken } from './lib/csrf';

export {
  OAUTH2_FETCH_LOG,
  OAUTH2_REUSE_LOG,
  buildOutlookIapAccessTokenRequest,
  buildOutlookScope,
  buildOutlookTokenRequest,
  chooseAccessTokenSource,
  computeTokenExpiration,
  decideAccessToken,
  formatOauth2String,
  generateOauth2String,
  parseAccessTokenResponse,
  parseAuthorizationCodeTokenResponse,
  resolveMicrosoftEndpoint,
} from './lib/oauth';
export type {
  AccessTokenDecision,
  Oauth2StringInput,
  Oauth2StringResult,
  OutlookAccessTokenSource,
  OutlookAccessTokens,
  OutlookAuthorizationCodeTokens,
  OutlookIapAccessTokenRequest,
  OutlookTokenApiResponse,
  OutlookTokenGrant,
  OutlookTokenRequest,
  OutlookTokenRequestInput,
  OutlookTokenState,
} from './lib/oauth';

export { computeOutlookUri, planOpenOutlookUri, planOutlookIapResponse } from './lib/outlook-uri';
export type {
  OutlookAuthError,
  OutlookAuthErrorCode,
  OutlookIapAuthorizeRequest,
  OutlookIapAuthorizeResponse,
  OutlookIapResponsePlan,
  OutlookOpenUriInput,
  OutlookOpenUriPlan,
  OutlookUriInput,
  OutlookUrlAction,
} from './lib/outlook-uri';

export {
  OUTLOOK_SMTP_AUTHENTICATION_INFO,
  computeFromFilterOnchange,
  computeSmtpAuthenticationInfo,
  computeSmtpAuthenticationOnchange,
  getPersonalMailServerLimit,
  shouldRunEncryptionOnchange,
  usesOutlookSmtpLogin,
  validateOutlookMailServer,
} from './lib/mail-server';
export type {
  FromFilterOnchange,
  OutlookMailServerInput,
  OutlookValidation,
  SmtpAuthenticationOnchange,
} from './lib/mail-server';

export {
  OUTLOOK_SERVER_TYPE_INFO,
  computeServerTypeInfo,
  computeServerTypeOnchange,
  getOutlookConnectionType,
  usesOutlookImapLogin,
  validateOutlookFetchmailServer,
} from './lib/fetchmail-server';
export type { FetchmailServerTypeOnchange, FetchmailValidation } from './lib/fetchmail-server';

export { computeMailServerValues, isOutlookSetupEndAction } from './lib/res-users';
export type { MailServerSetupValues } from './lib/res-users';

export {
  buildImapXoauth2Authenticator,
  buildSmtpXoauth2Command,
  encodeXoauth2Param,
} from './lib/xoauth2';

export {
  OUTLOOK_OAUTH_ERROR_REDIRECT,
  checkOutlookEmailMatch,
  computeOutlookRedirectUrl,
  decodeIdTokenPayload,
  extractEmailFromIdToken,
  isValidOutlookCsrfToken,
  parseOutlookOauthState,
  planOutlookTokenStorage,
} from './lib/oauth-callback';
export type {
  OutlookCallbackTokens,
  OutlookEmailCheckInput,
  OutlookOauthState,
  OutlookRedirectInput,
  OutlookTokenStoragePlan,
} from './lib/oauth-callback';

// Public entry point: pure ports of Odoo 20 google_gmail behavior (Gmail OAuth
// URI and callback state, token refresh decisions, XOAUTH2 SASL strings,
// mail/fetchmail server Gmail onchanges and constraints, res.users setup
// values and IAP error messages). Implementation lives in lib/ and is private
// (packages/README.md). HTTP calls, ORM reads/writes, cron and the views are
// not ported; docs/diff/google-gmail.md maps every method to ported, gap or out
// of scope.

export {
  DATABASE_UUID_PARAM,
  DEFAULT_GMAIL_IAP_ENDPOINT,
  GMAIL_AUTHORIZE_ENDPOINT,
  GMAIL_CLIENT_ID_PARAM,
  GMAIL_CLIENT_SECRET_PARAM,
  GMAIL_CONFIRM_PATH,
  GMAIL_CSRF_SCOPE,
  GMAIL_IAP_ACCESS_TOKEN_PATH,
  GMAIL_IAP_AUTHORIZE_PATH,
  GMAIL_IAP_CONFIRM_PATH,
  GMAIL_IAP_CONTACT_ERROR,
  GMAIL_IAP_ENDPOINT_PARAM,
  GMAIL_IMAP_HOST,
  GMAIL_IMAP_PORT,
  GMAIL_SERVICE_SCOPE,
  GMAIL_SMTP_HOST,
  GMAIL_SMTP_PORT,
  GMAIL_TOKEN_ENDPOINT,
  GMAIL_TOKEN_FETCH_ERROR,
  GMAIL_TOKEN_REQUEST_TIMEOUT,
  GMAIL_TOKEN_VALIDITY_THRESHOLD,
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

export { buildGmailCsrfMessage, computeGmailCsrfToken } from './lib/csrf';

export {
  OAUTH2_FETCH_LOG,
  OAUTH2_REUSE_LOG,
  buildGmailIapAccessTokenRequest,
  buildGmailTokenRequest,
  chooseAccessTokenSource,
  computeTokenExpiration,
  decideAccessToken,
  formatOauth2String,
  generateOauth2String,
  parseAccessTokenResponse,
  parseAuthorizationCodeTokenResponse,
} from './lib/oauth';
export type {
  AccessTokenDecision,
  GmailAccessTokenSource,
  GmailAccessTokens,
  GmailAuthorizationCodeTokens,
  GmailIapAccessTokenRequest,
  GmailTokenApiResponse,
  GmailTokenGrant,
  GmailTokenRequest,
  GmailTokenRequestInput,
  GmailTokenState,
  Oauth2StringInput,
  Oauth2StringResult,
} from './lib/oauth';

export { computeGmailUri, planGmailIapResponse, planOpenGmailUri } from './lib/gmail-uri';
export type {
  GmailAuthError,
  GmailAuthErrorCode,
  GmailIapAuthorizeRequest,
  GmailIapAuthorizeResponse,
  GmailIapResponsePlan,
  GmailOpenUriInput,
  GmailOpenUriPlan,
  GmailUriInput,
  GmailUrlAction,
} from './lib/gmail-uri';

export {
  GMAIL_SMTP_AUTHENTICATION_INFO,
  computeFromFilterOnchange,
  computeSmtpAuthenticationInfo,
  computeSmtpAuthenticationOnchange,
  shouldRunEncryptionOnchange,
  usesGmailSmtpLogin,
  validateGmailMailServer,
} from './lib/mail-server';
export type {
  FromFilterOnchange,
  GmailMailServerInput,
  GmailValidation,
  SmtpAuthenticationOnchange,
} from './lib/mail-server';

export {
  GMAIL_SERVER_TYPE_INFO,
  computeServerTypeInfo,
  computeServerTypeOnchange,
  getGmailConnectionType,
  usesGmailImapLogin,
  validateGmailFetchmailServer,
} from './lib/fetchmail-server';
export type { FetchmailServerTypeOnchange, FetchmailValidation } from './lib/fetchmail-server';

export { computeMailServerValues, isGmailSetupEndAction } from './lib/res-users';
export type { MailServerSetupValues } from './lib/res-users';

export {
  buildImapXoauth2Authenticator,
  buildSmtpXoauth2Command,
  encodeXoauth2Param,
} from './lib/xoauth2';

export {
  GMAIL_OAUTH_ERROR_MESSAGE,
  GMAIL_OAUTH_ERROR_REDIRECT,
  checkGmailEmailMatch,
  computeGmailRedirectUrl,
  isValidGmailCsrfToken,
  parseGmailOauthState,
  planGmailTokenStorage,
} from './lib/oauth-callback';
export type {
  GmailCallbackTokens,
  GmailEmailCheckInput,
  GmailOauthState,
  GmailRedirectInput,
  GmailTokenStoragePlan,
} from './lib/oauth-callback';

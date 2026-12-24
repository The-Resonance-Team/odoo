// Public entry point: pure ports of the Odoo 20 auth_totp_mail addon.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// wiring, controllers, mail sending, QWeb templates, views, data and static
// assets are not ported; docs/diff/auth_totp_mail.md maps every method to
// ported, out of scope or unknown.

export type { TotpMailErrorCode } from './lib/errors';
export { TotpMailError } from './lib/errors';

export type { TotpKey, TotpMatchOptions } from './lib/hotp';
export { hotp, matchTotp, TOTP_DIGITS, TOTP_TIMESTEP } from './lib/hotp';

export { pythonCapitalize, pyStrRepr } from './lib/py-repr';

export type {
  TotpMailAuthInfo,
  TotpMailCodeAccessInput,
  TotpMailCodeInput,
  TotpMailKeyInput,
  TotpMailSession,
  TotpRateLimitType,
} from './lib/totp-mail-code';
export {
  buildTotpMailAuthInfo,
  checkTotpRateLimit,
  computeTotpMailCode,
  computeTotpMailCodeForUser,
  computeTotpMailKey,
  isTotpMailCodeAuthorized,
  matchTotpMailCode,
  signDatabaseHmac,
  TOTP_MAIL_CODE_ERROR,
  TOTP_MAIL_CODE_EXPIRATION_SECONDS,
  TOTP_MAIL_CODE_SCOPE,
  TOTP_MAIL_CODE_TIMESTEP,
  TOTP_MAIL_CODE_WINDOW,
  TOTP_MAIL_NO_CODE,
  TOTP_RATE_LIMIT_MESSAGES,
  TOTP_RATE_LIMITS,
  totpMailCounter,
  totpMailKeyMessage,
} from './lib/totp-mail-code';

export type { AuthTotpPolicy, MfaTypeInput, MfaUrlInput, RpcApiKeysOnlyInput } from './lib/mfa';
export {
  AUTH_TOTP_POLICY_SELECTION,
  computeAuthTotpEnforce,
  computeMfaType,
  computeMfaUrl,
  computeRpcApiKeysOnly,
  MFA_TYPE_TOTP_MAIL,
  onchangeAuthTotpEnforce,
  TOTP_MAIL_LOGIN_URL,
} from './lib/mfa';

export type {
  DeviceRef,
  NewConnectionInput,
  SecurityUpdateContent,
  SecurityUpdateNotification,
  TotpSecretValues,
  UserDevices,
} from './lib/security-notifications';
export {
  classifyDevicesByUser,
  computeSuggest2fa,
  deviceRemovedContent,
  SECURITY_UPDATE_2FA_ACTIVATED,
  SECURITY_UPDATE_2FA_DEACTIVATED,
  SECURITY_UPDATE_DEVICE_REMOVED_SUBJECT,
  SECURITY_UPDATE_NEW_CONNECTION,
  securityUpdateForTotpSecret,
  shouldNotifyNewConnection,
} from './lib/security-notifications';

export type {
  AccountSettingsAction,
  DisplayNotificationAction,
  InvitableUser,
  InviteEmailValues,
} from './lib/invite';
export {
  buildAccountSettingsAction,
  buildInviteEmailValues,
  buildInviteNotification,
  selectUsersToInvite,
  TOTP_INVITE_URL,
} from './lib/invite';

export type {
  TotpMailCodeContext,
  TotpMailCodeContextInput,
  TotpMailCodeEmailValues,
  WebTotpInput,
  WebTotpPlan,
} from './lib/send-code';
export {
  buildTotpMailCodeContext,
  buildTotpMailCodeEmailValues,
  checkTotpMailRecipient,
  planWebTotp,
  TOTP_MAIL_PRE_AUTH_REQUIRED,
} from './lib/send-code';

export type { IdentityCredential, NormalizedIdentityCredential } from './lib/identity';
export { normalizeTotpMailCredential, pythonInt, TOTP_MAIL_AUTH_METHOD } from './lib/identity';

export type { AuthMethodTemplates, RpcErrorLike } from './lib/frontend';
export {
  shouldRequestTotpMailCode,
  totpMailAuthMethodTemplates,
  totpMailSendErrorMessage,
} from './lib/frontend';

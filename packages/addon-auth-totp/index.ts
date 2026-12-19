// Public entry point: pure ports of Odoo 20 auth_totp behavior, the two-factor
// authentication addon (models/totp.py, models/res_users.py, the wizard,
// controllers/home.py and ir_http.py). Implementation lives in lib/ and is
// private (packages/README.md). ORM writes, the auth_totp.device/apikeys
// storage, rate-limit rows, sessions, controllers and views are not ported;
// docs/diff/auth-totp.md maps every method to ported, gap or out of scope.

export {
  TOTP_ALGORITHM,
  TOTP_DIGITS,
  TOTP_SECRET_SIZE,
  TOTP_TIMESTEP,
  hotp,
  matchTotp,
} from './lib/totp';
export type { TotpMatchOptions } from './lib/totp';

export { compressTotpSecret, generateTotpSecret, normalizeTotpSecret } from './lib/secret';

export { TotpError } from './lib/errors';
export type { TotpErrorCode } from './lib/errors';

export {
  TOTP_CODE_FORMAT_MESSAGE,
  TOTP_CODE_REUSE_MESSAGE,
  TOTP_INVALID_CODE_MESSAGE,
  TOTP_MFA_URL,
  canDisableTotp,
  checkTotpCredentials,
  computeMfaType,
  computeMfaUrl,
  computeSessionTokenFields,
  computeTotpEnabled,
  normalizeTotpToken,
  trySettingTotp,
  usesApiKeysOnly,
} from './lib/credentials';
export type {
  TotpAuthResult,
  TotpCredentialInput,
  TotpCredentialResult,
  TotpDisableAccessInput,
  TotpEnabledInput,
  TotpSettingInput,
  TotpSettingResult,
} from './lib/credentials';

export { TOTP_RATE_LIMITS, isTotpRateLimited, totpRateLimitMessage } from './lib/rate-limit';
export type { TotpLimitType } from './lib/rate-limit';

export {
  TRUSTED_DEVICE_AGE_DAYS,
  TRUSTED_DEVICE_COOKIE,
  buildTrustedDeviceName,
  checkDeviceCredentialsForUid,
  getTrustedDeviceAgeSeconds,
  isTrustedDeviceLogin,
  trustedDeviceCookieOptions,
} from './lib/trusted-device';
export type {
  DeviceCredentialCheckInput,
  TrustedDeviceCookieOptions,
  TrustedDeviceLoginInput,
  TrustedDeviceNameInput,
} from './lib/trusted-device';

export { buildTotpKeyUri } from './lib/key-uri';
export type { TotpKeyUriInput } from './lib/key-uri';

export {
  TOTP_ENABLED_MESSAGE,
  buildTotpDisabledAction,
  buildTotpEnabledAction,
  formatTotpDisabledMessage,
} from './lib/actions';
export type { TotpNotificationAction } from './lib/actions';

export {
  TOTP_ALREADY_ENABLED_MESSAGE,
  TOTP_ENABLE_SELF_ONLY_MESSAGE,
  TOTP_NUMERIC_CODE_MESSAGE,
  TOTP_VERIFICATION_FAILED_MESSAGE,
  parseVerificationCode,
  planTotpEnable,
  planTotpEnableWizard,
} from './lib/wizard';
export type { TotpEnableInput, TotpEnableResult, TotpEnableWizardPlan } from './lib/wizard';

export { totpEnableSearchDomain } from './lib/search';
export type { TotpEnableSearchDomain, TotpEnableSearchInput } from './lib/search';

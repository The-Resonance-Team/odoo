// Public entry point: pure ports of the Odoo 20 mail_plugin addon.
// Implementation lives in lib/ and is private (packages/README.md). HTTP
// controllers, ORM reads and writes, API-key creation, HMAC secrets, alias
// lookup, partner matching, email normalization, image data URIs, date
// formatting and translations fetching are caller-supplied; docs/diff/
// mail-plugin.md maps every method to ported, gap or out of scope.

export {
  MAIL_PLUGIN_ALLOWED_MODELS,
  MAIL_PLUGIN_TRANSLATION_MODULES,
  isMailPluginModelAllowed,
  mailModelsAccessWhitelist,
  translationModulesWhitelist,
} from './lib/access';

export {
  AUTH_CHECK_VERSION,
  AUTH_CODE_MAX_AGE_SECONDS,
  DEFAULT_ACCESS_TOKEN_EXPIRATION_DAYS,
  OUTLOOK_AUTH_SCOPE,
  PLUGIN_SCOPE_PREFIX,
  decodeAuthCode,
  encodeAuthCode,
  planAccessToken,
  resolveAccessTokenExpirationDays,
} from './lib/auth-code';
export type {
  AccessTokenError,
  AccessTokenInput,
  AccessTokenPlan,
  AuthCodePayload,
  DecodeAuthCodeOptions,
  EncodeAuthCodeInput,
} from './lib/auth-code';

export {
  AUTH_ERROR_TEMPLATE,
  AUTH_TEMPLATE,
  ONLY_INTERNAL_USERS_ERROR,
  planAuthPage,
} from './lib/auth-page';
export type { AuthPagePlan } from './lib/auth-page';

export { buildAuthRedirect, computeAuthAppName } from './lib/auth-redirect';
export type { AuthRedirectInput } from './lib/auth-redirect';

export { decodeAttachments, mailTimestampSeconds, planLogMail } from './lib/log-mail';
export type { LogMailInput, LogMailPlan, LogMailValues } from './lib/log-mail';

export { OUTLOOK_SCOPE, decideOutlookAuth } from './lib/outlook-auth';
export type {
  OutlookAuthInput,
  OutlookAuthResult,
  OutlookCredentialsCheck,
} from './lib/outlook-auth';

export {
  BAD_EMAIL_ERROR,
  MISSING_PARTNER_OR_EMAIL_ERROR,
  NOTIFICATION_ADDRESS_ERROR,
  computePartnerPayload,
  planPartnerCreate,
  planPartnerGet,
} from './lib/partner';
export type {
  ParsedContact,
  PartnerContactData,
  PartnerCreateInput,
  PartnerCreatePlan,
  PartnerGetError,
  PartnerGetInput,
  PartnerGetResult,
  PartnerPayload,
  PartnerPayloadOptions,
  PartnerRecord,
} from './lib/partner';

export { planRecordRedirect } from './lib/redirect';
export type { RecordRedirectInput, RecordRedirectPlan } from './lib/redirect';

export {
  SEARCH_DEFAULT_LIMIT,
  SEARCH_MIN_TERM_LENGTH,
  buildPartnerSearchDomain,
  normalizeSearchTerms,
  planPartnerSearch,
} from './lib/search-records';
export type {
  PartnerSearchDomain,
  PartnerSearchInput,
  PartnerSearchLeaf,
  PartnerSearchPlan,
} from './lib/search-records';

export { mergeTranslations } from './lib/translations';
export type { ModuleTranslation, ModuleTranslations, TranslationMessage } from './lib/translations';

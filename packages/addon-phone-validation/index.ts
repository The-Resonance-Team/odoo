// Public entry point: pure ports of Odoo 20 phone_validation behavior.
// Implementation lives in lib/ and is private (packages/README.md). The
// phonenumbers library stays behind a provider interface, and ORM wiring,
// controllers, views, SQL and DML are not ported; docs/diff/phone-validation.md
// maps every method to ported, gap or out of scope.

export type {
  CompanionPhoneFields,
  CountryPhoneInfo,
  FormatPhoneOptions,
  PhoneNumberFormat,
  PhoneNumberProvider,
  PhoneRegionData,
  PhoneValidationErrorCode,
  PossibleNumberReason,
} from './lib/format';
export {
  companionPhoneFields,
  formatPhone,
  formatPhoneForDisplay,
  formatPhoneNumber,
  getRegionData,
  parsePhone,
  PhoneValidationError,
} from './lib/format';

export type {
  CountryRef,
  PhoneCountryRecord,
  PhoneCountryResolutionInput,
  PhoneFormatInput,
  PhoneNumberResolutionInput,
  RecipientFieldValue,
  RecipientInfo,
  RecipientPartnerInput,
  RecipientRecordInput,
  RecipientsInfoOptions,
} from './lib/fields';
export {
  formatRecordPhone,
  getCountryByRecord,
  getCountryField,
  getNumberFields,
  getRecipientsInfo,
  resolvePhoneCountry,
  resolvePhoneNumber,
} from './lib/fields';

export type {
  BlacklistAddPlan,
  BlacklistCreatePlan,
  BlacklistEntry,
  BlacklistRemovePlan,
  BlacklistSearch,
  BlacklistValue,
  PortalUserNumbers,
  SanitizeNumber,
  SanitizeSearchNumber,
} from './lib/blacklist';
export {
  collectPortalNumbersToBlacklist,
  planBlacklistAdd,
  planBlacklistCreate,
  planBlacklistRemove,
  sanitizeBlacklistSearch,
  sanitizeBlacklistWrite,
} from './lib/blacklist';

export type {
  BlacklistedInput,
  BlacklistedSearchKind,
  BlacklistedState,
  PhoneFieldCheck,
  PhoneMobileSearchInput,
  PhoneMobileSearchPlan,
} from './lib/thread';
export {
  checkPhoneField,
  computeBlacklisted,
  computePhoneFormatted,
  computePhoneSanitized,
  getPhoneMobileSearchFields,
  getSanitizeTriggers,
  planPhoneMobileSearch,
  planSearchSanitizedBlacklisted,
  stripPhoneFormatting,
} from './lib/thread';

export type {
  SchedulePhoneAssignment,
  SchedulePhonePair,
  SchedulePhonePartner,
} from './lib/activity';
export { getPhoneNumberFromRecord, planActivitySchedulePhone } from './lib/activity';

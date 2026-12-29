// Public entry point: pure ports of Odoo 20 mass_mailing_sms. Implementation
// lives in lib/ and is private (packages/README.md). ORM wiring, recordsets,
// searches, writes, IAP calls, the bus, cron, views, data, controllers and the
// wizards stay in the caller. docs/diff/mass_mailing_sms.md maps every method
// to ported, gap or out of scope.

export type { SmsFailureType } from './lib/trace';
export {
  ensureSmsTraceCode,
  randomSmsTraceCode,
  SMS_FAILURE_TYPE_SELECTION,
  SMS_TRACE_CODE_SIZE,
  SMS_TRACE_TYPE,
} from './lib/trace';

export type {
  AbTestingSmsWinnerSelection,
  SmsIapFailureFlags,
  SmsKpiValues,
  SmsLinkPlaceholderInput,
  SmsLinkPlaceholders,
} from './lib/mailing';
export {
  AB_TESTING_SMS_DESCRIPTION_FIELDS,
  AB_TESTING_SMS_WINNER_SELECTIONS,
  applySmsDefaultKeepArchives,
  canBeMailingTemplate,
  computeBodyPlaintext,
  computeMediumId,
  computeSmsIapFailureFlags,
  DEFAULT_AB_TESTING_SMS_WINNER_SELECTION,
  getDefaultAbTestingCampaignValues,
  getPrettyMailingType,
  getSmsLinkReplacementsPlaceholders,
  isSmsAbTestingSibling,
  MAIL_MAILING_TYPE,
  normalizeSmsSubjectOnCreate,
  prepareSmsStatisticsEmailValues,
  shouldSetDefaultSmsSource,
  SMS_MAILING_TYPE,
} from './lib/mailing';

export type { MailingSubscriptionLike } from './lib/list';
export {
  contactsSmsContext,
  MAILING_LIST_SMS_SELECT_FIELDS,
  mailingGetOptOutListSms,
  sendMailingSmsContext,
} from './lib/list';

export type { PartnerLike } from './lib/contact';
export { fromPartnersGetCreateVals, fromPartnersGetMatchUniqueFieldNames } from './lib/contact';

export type {
  MassSmsTraceValues,
  PrepareMassSmsTraceInput,
  PrepareMassSmsTraceResult,
} from './lib/composer';
export { getUnsubscribeInfo, getUnsubscribeUrl, prepareMassSmsTraceValues } from './lib/composer';

export type { SmsLinkUpdateInput } from './lib/sms-sms';
export { TEXT_URL_REGEX, updateBodyShortLinks } from './lib/sms-sms';

export type {
  MailingDoneWrite,
  MailingLike,
  SmsProviderState,
  SmsTraceLike,
  TraceStatusUpdate,
  TraceUpdatePlan,
} from './lib/sms-tracker';
export {
  planMailingsMarkedDone,
  planSmsTraceUpdate,
  SMS_STATE_TO_TRACE_STATUS,
  TRACE_STATUSES_TO_IGNORE,
  traceStatusFromSmsState,
} from './lib/sms-tracker';
export type { SmsTraceStatus } from './lib/sms-tracker';

export type { MassMailingSmsUtmRef } from './lib/utm';
export { MASS_MAILING_SMS_UTM_REFS } from './lib/utm';

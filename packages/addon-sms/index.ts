// Public entry point: pure ports of Odoo 20 sms.sms and sms.template
// behavior. Implementation lives in lib/ and is private
// (packages/README.md). ORM wiring, searches, record locks, writes, IAP calls,
// the bus and the cron, views, data and controllers are not ported;
// docs/diff/sms-core.md maps every method to ported, out of scope or unknown.

export type { SmsState } from './lib/sms-state';
export {
  BOUNCE_DELIVERY_ERRORS,
  computeSmsTrackerIds,
  DELIVERY_ERRORS,
  IAP_TO_SMS_STATE_SUCCESS,
  planSmsStateUpdate,
} from './lib/sms-state';
export type { SmsStateUpdatePlan, SmsTrackerCandidate, SmsTrackerRecord } from './lib/sms-state';

export type {
  SmsIapMessage,
  SmsIapNumber,
  SmsMessageRecord,
  SmsProviderResult,
  SmsSendFailurePlan,
  SmsSendResultUpdate,
  SmsSendResultsOptions,
  SmsTrackerUpdate,
  SmsUuidRecord,
} from './lib/sms-send';
export {
  buildSmsMessages,
  collectNoCreditNotifications,
  planSmsSendFailure,
  planSmsSendResults,
} from './lib/sms-send';

export type {
  SmsNotificationAction,
  SmsNotificationType,
  SmsQueueProgress,
  SmsResendPlan,
  SmsResendRecord,
} from './lib/sms-queue';
export {
  getSendBatchSize,
  planResendFailed,
  planSmsQueueProgress,
  resolveSmsCompany,
  splitSmsBatch,
} from './lib/sms-queue';

export type { SmsGcOptions, SmsGcPlan, SmsGcRecord } from './lib/sms-gc';
export { planSmsGc } from './lib/sms-gc';

export type {
  RenderingRestrictionValues,
  SmsTemplateAccessValues,
  SmsTemplateModelRecord,
} from './lib/sms-template';
export {
  applySmsTemplateDefaultGet,
  checkSmsTemplateAccessRight,
  computeSmsTemplateRenderModel,
  hasUnsafeSmsTemplateBody,
  isRenderingRestricted,
  isSmsTemplateRenderingRestricted,
  SMS_TEMPLATE_UNRESTRICTED_RENDERING,
} from './lib/sms-template';

export type {
  SmsRecipientPartner,
  SmsRecipientResolution,
  SmsRecipientResolutionInput,
} from './lib/sms-recipients';
export { resolveSmsRecipients } from './lib/sms-recipients';

// Public entry point: pure ports of Odoo 20 sms. Implementation lives in lib/
// and is private (packages/README.md). ORM wiring, recordsets, searches,
// writes, IAP calls, the bus, the cron, views, data, controllers and the
// wizards are not ported; docs/diff/sms-core.md, docs/diff/sms-mail.md and
// docs/diff/sms-misc.md map every method to ported, gap or out of scope.

export type {
  SmsState,
  SmsStateUpdatePlan,
  SmsTrackerCandidate,
  SmsTrackerRecord,
} from './lib/sms-state';

export {
  BOUNCE_DELIVERY_ERRORS,
  computeSmsTrackerIds,
  DELIVERY_ERRORS,
  IAP_TO_SMS_STATE_SUCCESS,
  planSmsStateUpdate,
} from './lib/sms-state';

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

export type { Domain, DomainLeaf } from './lib/domain';

export type { SmsErrorNotification } from './lib/mail-message';

export { computeHasSmsError, searchHasSmsError } from './lib/mail-message';

export type { SmsIdNotification, SmsRecordRef } from './lib/mail-notification';

export { computeSmsIdAssignment } from './lib/mail-notification';

export type {
  SmsFollowerRecord,
  SmsRecipientDataValues,
  SmsRecipientInfo,
} from './lib/mail-followers';

export { computeSmsRecipientData } from './lib/mail-followers';

export type {
  MessageSmsRecipientValues,
  MessageSmsRecipients,
  PhoneRecipientInfo,
  SmsMessagePostPlan,
  SmsScheduleMassPlan,
  SmsScheduleMassValues,
} from './lib/mail-thread';

export {
  computeMessageHasSmsError,
  formatSmsNumber,
  planMessageSmsRecipients,
  planSmsMessagePost,
  planSmsScheduleMass,
  searchMessageHasSmsError,
  smsContentToRenderedHtml,
} from './lib/mail-thread';

export type {
  PartnerPhone,
  PlannedSms,
  PlannedSmsNotification,
  SmsMessageRef,
  SmsNotificationPlan,
  SmsNotificationValues,
  SmsRecipientRow,
} from './lib/mail-thread-notify';

export {
  getNotifyValidParameters,
  planSmsNotifications,
  shouldCancelSmsNotifications,
} from './lib/mail-thread-notify';

export type {
  ScheduledMessageEditFormAction,
  ScheduledMessageEditFormValues,
  ScheduledMessagePostPlan,
  ScheduledMessagePostValues,
} from './lib/mail-scheduled-message';

export {
  planScheduledMessageEditForm,
  planScheduledMessagePost,
} from './lib/mail-scheduled-message';

export type {
  NotificationUpdatePlan,
  NotificationWriteValues,
  ProviderErrorUpdate,
  SmsNotificationStatus,
  SmsWriteValues,
  TrackerStateUpdatePlan,
} from './lib/sms-tracker';

export {
  getIgnoredNotificationStatuses,
  planNotificationUpdate,
  planProviderErrorUpdate,
  planSmsWriteFromState,
  planTrackerStateUpdate,
  SMS_STATE_TO_NOTIFICATION_STATUS,
  smsStateToNotificationStatus,
} from './lib/sms-tracker';

export type { SmsApiProvider } from './lib/res-company';

export { DEFAULT_SMS_API_PROVIDER, getSmsApiProvider } from './lib/res-company';

export type {
  SmsActionModel,
  SmsActionRunInput,
  SmsActionWarningInput,
  SmsComposerContextDefaults,
} from './lib/ir-actions-server';

export {
  generateSmsActionName,
  getSmsActionWarnings,
  isSmsAvailableModel,
  planSmsActionRun,
  shouldResetSmsTemplate,
  smsNameDepends,
  smsWarningDepends,
} from './lib/ir-actions-server';

export type {
  MailThreadSmsCandidate,
  MailThreadSmsDomain,
  MailThreadSmsModel,
} from './lib/ir-model';

export { isMailThreadSms, planMailThreadSmsSearch, smsPotentialFields } from './lib/ir-model';

export type { SmsAccountWizardAction, SmsAccountWizardModel } from './lib/iap-account';

export {
  buildRegistrationWizardAction,
  buildSenderNameWizardAction,
  extendAccountInfo,
} from './lib/iap-account';

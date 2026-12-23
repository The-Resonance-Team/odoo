/**
 * Public Poland KSeF Offline24 entry point.
 *
 * Ports the pure behavior of Odoo 20's l10n_pl_edi_offline: the working-day
 * deadline arithmetic and Warsaw dates, the Latarnia announcement
 * reconciliation and queue pause, the offline submission queue, retry, batch
 * and deferral decisions, the KSeF status mapping, the Offline24 preparation
 * validation and payload values, the certificate QR path and the offline
 * submission decisions. Implementation stays private under lib/; the ORM
 * fields, HTTP clients, certificates, cron triggers, PDF rendering, views and
 * reports are out of scope (docs/diff/l10n-pl-edi-offline.md).
 */
export {
  DEFAULT_RATE_LIMIT_SECONDS,
  FAILURE_RETRY_MS,
  KSEF_STATUS_CRON_XMLID,
  LATARNIA_API_URL,
  LATARNIA_BLOCKING_STATUSES,
  LATARNIA_RECHECK_MS,
  LATARNIA_TEST_MODE,
  NEXT_BATCH_DELAY_MS,
  OFFLINE_BATCH_SIZE,
  OFFLINE_CRON_XMLID,
  OFFLINE_QUEUE_ORDER,
  OFFLINE_STATUSES,
} from './lib/constants';
export type { OfflineStatus } from './lib/constants';

export {
  addWorkingDays,
  easterSunday,
  offlineDeadline,
  parseLatarniaDatetime,
  polishHolidays,
  warsawDate,
} from './lib/dates';
export type { CivilDate } from './lib/dates';

export { isOfflineStatus } from './lib/offline-status';

export {
  applyDeadlineEvent,
  deadlineAdjustedMessage,
  eventOverlapsSubmissionPeriod,
  latestLatarniaMessages,
  latarniaBlocksSubmission,
  latarniaPausePlan,
  reconcileLatarnia,
} from './lib/latarnia';
export type {
  DeadlineUpdate,
  LatarniaMessage,
  LatarniaPausePlan,
  LatarniaStatusData,
  OfflineMoveDeadline,
  ReconcileLatarniaInput,
  ReconcileLatarniaResult,
} from './lib/latarnia';

export { latarniaMessages, latarniaStatus, latarniaTestMode } from './lib/latarnia-service';

export {
  RATE_LIMITED_MESSAGE,
  SUBMISSION_FAILED_MESSAGE,
  companyBatch,
  companyRateLimitRetry,
  deferCompanyQueue,
  deferOfflineQueue,
  failureRetryAt,
  isDueForSubmission,
  nextBatchAt,
  offlineQueueDomain,
  postBatchPlan,
  rateLimitRetryAt,
} from './lib/queue';
export type {
  CompanyBatch,
  CompanyDeferralPlan,
  DeferOfflineQueueInput,
  DeferOfflineQueuePlan,
  Domain,
  DomainLeaf,
  PostBatchPlan,
  QueuedMoveState,
} from './lib/queue';

export {
  KSEF_STATUS_MAPPING,
  OFFLINE_RESET_ERROR,
  applyOfflineStatus,
  offlineResetError,
  showResetToDraftButton,
} from './lib/status';
export type {
  ApplyOfflineStatusResult,
  KsefMoveStatus,
  KsefStatusEntry,
  OfflineStatusValues,
} from './lib/status';

export {
  ACCEPTED_PDF_FAILED_MESSAGE,
  FROZEN_XML_ATTACHED_MESSAGE,
  OFFLINE_PDF_FAILED_MESSAGE,
  PREPARATION_CERTIFICATE_ERROR,
  PREPARATION_FROZEN_XML_ERROR,
  PREPARATION_KEY_USAGE_ERROR,
  PREPARATION_UNSUPPORTED_ERROR,
  correctedInvoiceWaiting,
  ksefUnavailableMessage,
  offlineCorrectedInvoiceError,
  offlinePreparationError,
  offlinePreparationValues,
  offlineXmlAttachment,
  shouldIssueOffline,
} from './lib/prepare';
export type {
  MandatoryFieldError,
  OfflinePreparationInput,
  OfflinePreparationValues,
  OfflineXmlAttachmentValues,
} from './lib/prepare';

export { certificateQrPath } from './lib/certificate-qr';
export type { CertificateQrPathInput } from './lib/certificate-qr';

export {
  MISSING_OFFLINE_REFERENCE_MESSAGE,
  OFFLINE_SUBMITTED_MESSAGE,
  offlineReferenceError,
  offlineSentValues,
  reusePreviousSession,
  timeoutRecovery,
} from './lib/submission';
export type { OfflineSentValues, TimeoutRecovery } from './lib/submission';

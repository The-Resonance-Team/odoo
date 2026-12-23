/**
 * Public Poland KSeF batch-download entry point.
 *
 * Ports the pure behavior of Odoo 20's l10n_pl_edi_batch: the batch state,
 * kind, error and expiry computes, the today and historic request windows,
 * the status-check and download retries, the import planning, the per-company
 * cron orchestration, the KSeF export payloads and the part decryption.
 * Implementation stays private under lib/; the ORM, HTTP client, attachments,
 * views and reports are out of scope (docs/diff/l10n-pl-edi-batch.md).
 */

export {
  BATCH_KINDS,
  BATCH_STATES,
  CRON_XMLIDS,
  GC_BATCH_AGE_DAYS,
  HISTORIC_REQUEST_DELAY_MS,
  IMPORT_SECONDS,
  KSEF_AFTER_HWM,
  KSEF_FIRST_DAY,
  KSEF_IN_PROGRESS,
  KSEF_READY,
  KSEF_WINDOW,
  MAX_RETRIES,
  ODOO_ERROR,
  ODOO_ERROR_DESCRIPTION,
  TODAY_REQUEST_DELAY_MS,
} from './lib/constants';
export type { BatchKind, BatchState } from './lib/constants';

export {
  addDays,
  expBackoffDelay,
  ksefDatetimeToUtc,
  ksefMidnight,
  startOfUtcDay,
} from './lib/dates';

export {
  IN_PROGRESS_STATES,
  batchDateExpiry,
  batchError,
  batchIsExpired,
  batchKind,
  batchPackage,
  isInProgress,
  shouldGcBatch,
  stateByCode,
  stateFromContent,
} from './lib/state';
export type { StateByCodeInput, StateFromContentInput } from './lib/state';

export {
  companiesToDownloadDomain,
  companyBatchesDomain,
  gcBatchesDomain,
  halfFetchedBillsDomain,
  historicCompaniesDomain,
  importedBillNumbersDomain,
  inSearchDomain,
  pendingHistoricDomain,
  recentlyRequestedDomain,
  todayInProgressDomain,
} from './lib/domains';
export type { Domain, DomainLeaf } from './lib/domains';

export { recentlyRequested, requestTodayDecision, todayInProgress } from './lib/today';
export type { TodayDateFromSource, TodayRequestDecision, TodayRequestInput } from './lib/today';

export {
  historicWindowDecision,
  lastHistoricBatch,
  pendingHistoricCompanyIds,
} from './lib/historic';
export type { HistoricWindowDecision, HistoricWindowInput } from './lib/historic';

export { checkStatusDecision } from './lib/status';
export type { CheckStatusDecision, CheckStatusInput } from './lib/status';

export {
  corruptZipErrorMessage,
  downloadFailureMessage,
  downloadRunDecision,
  missingPartIndexes,
  raiseRetryCount,
  retryDownload,
} from './lib/download';
export type {
  DownloadRunDecision,
  DownloadRunInput,
  RetryCountInput,
  RetryCountOutcome,
  RetryDownloadDecision,
  RetryDownloadInput,
} from './lib/download';

export {
  existingImportedNumbers,
  halfFetchedBills,
  importRemaining,
  importTarget,
  importTimeBudgetReached,
  ksefNumbersFromZipNames,
  ksefXmlAttachmentValues,
  latestBatchByDateTo,
  newKsefNumbers,
  postImportDecision,
  truncatedRestRequest,
} from './lib/batch-import';
export type { ImportTarget, KsefXmlAttachmentInput, PostImportDecision } from './lib/batch-import';

export { runForAllCompanies } from './lib/run-all';
export type {
  CompanyRunOutcome,
  RunForAllCompaniesInput,
  RunForAllCompaniesResult,
} from './lib/run-all';

export {
  KSEF_BATCH_ROLES,
  b64,
  formatKsefRequestDate,
  ksefBatchExportPayload,
  ksefBatchStatusValues,
  prettyJson,
  u64,
} from './lib/ksef-api';
export type {
  KsefBatchExportInput,
  KsefBatchExportPayload,
  KsefBatchPartValues,
  KsefBatchStatusAnswer,
  KsefBatchStatusValues,
  KsefStatusPart,
} from './lib/ksef-api';

export {
  decryptKsefBatchPart,
  ksefPartAttachmentValues,
  mergeDecryptedParts,
  partAttachmentName,
} from './lib/decrypt';
export type { DecryptedPart, KsefPartAttachmentInput } from './lib/decrypt';

export {
  KSEF_BATCH_BUSY_NOTIFICATION,
  KSEF_BATCH_REQUESTED_NOTIFICATION,
  importFromKsefNotification,
} from './lib/account-move';
export type { ImportFromKsefInput, KsefBatchNotification } from './lib/account-move';

export type {
  BatchContent,
  BatchPartSnapshot,
  BatchSnapshot,
  BillSnapshot,
  KsefPackage,
  KsefPackagePart,
  KsefStatus,
} from './lib/types';

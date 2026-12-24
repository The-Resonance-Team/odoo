// Public entry point: pure ports of Odoo 20 snailmail. Implementation lives in
// lib/ and is private (packages/README.md). ORM models, controllers, views,
// assets, QWeb templates, translations, PDF rendering and the IAP calls are not
// ported; docs/diff/snailmail.md maps every method to ported, gap or out of
// scope.

export type { Domain, DomainLeaf } from './lib/domain';

export { SNAILMAIL_COUNTRIES } from './lib/countries';

export type {
  LetterAddressValues,
  SnailmailAddressFormatValues,
  SnailmailCountryNameValues,
  SnailmailLetterAddressField,
} from './lib/partner';
export {
  computeSnailmailAddressFormat,
  computeSnailmailCountryName,
  extractLetterAddressValues,
  LETTER_ADDRESS_UPDATE_STATES,
  SNAILMAIL_LETTER_ADDRESS_FIELDS,
} from './lib/partner';

export type {
  CoverAddress,
  CoverAddressValues,
  LetterAddressCompleteness,
  LetterAddressSnapshot,
  LetterDisplayNameValues,
  LetterNotificationInput,
  LetterNotificationValues,
  PartnerAddressRecord,
} from './lib/letter';
export type { LetterState, SnailmailErrorCode } from './lib/letter';
export {
  buildLetterAddressSnapshot,
  computeCoverAddress,
  computeCoverAddressSplit,
  computeLetterDisplayName,
  computeLetterReference,
  countPdfPages,
  DEFAULT_ENDPOINT,
  DEFAULT_LETTER_STATE,
  DEFAULT_TIMEOUT,
  ERROR_CODES,
  isLetterAddressComplete,
  LETTER_REQUIRED_ADDRESS_FIELDS,
  LETTER_STATE_SELECTION,
  planLetterNotification,
  PRINT_ENDPOINT,
  SNAILMAIL_COMPANY_DEFAULTS,
  WEBHOOK_PATH,
  WEBHOOK_SIGNING_KEY_BYTES,
  WEBHOOK_SIGNING_KEY_PARAM,
} from './lib/letter';

export type {
  LetterAttachmentValues,
  LetterDocument,
  LetterDocumentInput,
  LetterDocumentPlan,
  LetterRoute,
  PostalAddress,
  PostalPartnerAddress,
} from './lib/letter-document';
export {
  ATTACHMENT_ERROR_MESSAGE,
  buildPostalAddress,
  INVALID_RECIPIENT_NAME_MESSAGE,
  planLetterDocument,
  resolveRecipientName,
} from './lib/letter-document';

export type { SnailmailFailureType } from './lib/snailmail-errors';
export { getSnailmailErrorMessage, getSnailmailFailureType } from './lib/snailmail-errors';

export type {
  PaperformatSelectionValues,
  PaperformatValues,
  PrintOptionLetter,
  PrintOptions,
  ReportNameSource,
  ReportNameValues,
} from './lib/letter-create';
export {
  A4_PAPERFORMAT_MESSAGE,
  computePrintOptions,
  computeReportFilename,
  DEFAULT_REPORT_NAME,
  isSupportedPaperformat,
  isWebhookSigningKeyConfigured,
  needsStandardReportLayout,
  PRINT_BATCH,
  selectPaperformat,
  selectReportNameSource,
  shouldRetrieveAttachment,
  UNSUPPORTED_EXTERNAL_REPORT_LAYOUTS,
  WEBHOOK_SIGNING_KEY_LENGTH,
} from './lib/letter-create';

export type {
  LetterAddressFields,
  LetterStateValues,
  LetterUpdatePlan,
  NotificationStateValues,
  PrintResponse,
  PrintResponseDocument,
  PrintResponseLetterPlan,
  PrintResponsePlan,
} from './lib/letter-print';
export {
  computeLetterAcceptedNote,
  CRON_RETRY_ERROR_CODES,
  cronLettersDomain,
  INVALID_ADDRESS_MESSAGE,
  planCancel,
  planInvalidAddressUpdate,
  planPrintResponse,
  planPrintStart,
  shouldPrintLetters,
  shouldPrintSingleLetter,
  shouldStopCronAfter,
  splitLettersByAddress,
} from './lib/letter-print';

export type { CancelSnailLettersDomainValues, SnailmailErrorValues } from './lib/mail';
export {
  CANCEL_SNAIL_LETTER_EXCLUDED_STATES,
  cancelSnailLettersDomain,
  computeSnailmailError,
  searchSnailmailError,
  shouldCancelSnailNotifications,
  SNAILMAIL_FAILURE_TYPES,
  SNAILMAIL_MESSAGE_TYPE,
  SNAILMAIL_NOTIFICATION_TYPE,
} from './lib/mail';

export type {
  FailureBodyValues,
  FailureNotificationNameValues,
  FailureViewAction,
  NotificationStatusIconValues,
  NotificationStatusTitleValues,
} from './lib/frontend';
export {
  buildFailureViewAction,
  computeFailureBody,
  computeFailureIconSrc,
  computeFailureNotificationName,
  computeNotificationFailureMessage,
  computeNotificationIcon,
  computeNotificationStatusIcon,
  computeNotificationStatusIconClass,
  computeNotificationStatusTitle,
  SNAILMAIL_FAILURE_ICON_SRC,
} from './lib/frontend';

export type {
  WebhookDecision,
  WebhookEvent,
  WebhookRejectionReason,
  WebhookRequestValues,
  WebhookSignatureValues,
} from './lib/webhook';
export {
  checkWebhookSignature,
  decideWebhookRequest,
  isKnownWebhookEvent,
  LETTER_STATUS_MAPPING,
  parseWebhookEvent,
  planWebhookUpdate,
  WEBHOOK_ACCEPTED_RESPONSE,
  WEBHOOK_SIGNATURE_HEADER,
  WEBHOOK_SIGNATURE_LENGTH,
} from './lib/webhook';

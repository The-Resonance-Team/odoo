// Public entry point: pure ports of Odoo 20 account_edi behavior
// (account.edi.document, account.edi.format, account.journal and account.move
// EDI computes, jobs and flow plans), plus the EDI attachment and invoice
// report decisions. Implementation lives in lib/ and is private
// (packages/README.md). The XML/HTTP transport, the web-service calls, the
// ORM writes and the views are not ported; docs/diff/account-edi.md maps every
// method to ported, gap or out of scope.

export type {
  BlockingLevel,
  EdiDocumentState,
  EdiDocumentStateInput,
  EdiErrorMessage,
  EdiFormatRef,
  EdiResetDocument,
  EdiState,
  EdiWebServiceDocument,
} from './lib/edi-state';
export {
  canForceCancel,
  checkEdiDocumentsForResetToDraft,
  computeEdiErrorMessage,
  computeEdiErrorCount,
  computeEdiShowAbandonCancelButton,
  computeEdiShowCancelButton,
  computeEdiState,
  computeEdiWebServicesToProcess,
  computeShowResetToDraftButton,
} from './lib/edi-state';

export type {
  EdiAttachmentRef,
  EdiContent,
  EdiContentInput,
  EdiDocumentWrite,
  EdiJob,
  EdiJobDocument,
  EdiMoveResult,
  EdiProcessDocument,
} from './lib/edi-document';
export {
  DEFAULT_BLOCKING_LEVEL,
  computeEdiContent,
  planEdiJobs,
  postprocessPostEdiResults,
} from './lib/edi-document';

export type {
  EdiCancelDocument,
  EdiCancelDocumentWrite,
  EdiCancelMoveState,
  EdiCancelPlan,
} from './lib/edi-cancel';
export { postprocessCancelEdiResults } from './lib/edi-cancel';

export type {
  EdiMailingAttachment,
  EdiMailingAttachments,
  EdiMailingInput,
} from './lib/edi-mailing';
export { filterEdiAttachmentsForMailing } from './lib/edi-mailing';

export {
  checkMoveConfiguration,
  formatErrorMessage,
  isCompatibleWithJournal,
  isEnabledByDefaultOnJournal,
  needsWebServices,
} from './lib/edi-format';

export type {
  EdiFormatCompatibility,
  EdiFormatSelection,
  JournalEdiDocument,
  JournalEdiWritePlan,
} from './lib/journal-edi';
export {
  computeCompatibleEdiIds,
  computeEdiFormatIds,
  planEdiFormatWrite,
} from './lib/journal-edi';

export type {
  CancelableEdiDocument,
  EdiCancelPostedPlan,
  EdiDocumentFlowRef,
  EdiPostPlan,
  PostEdiFormatDecision,
  PostEdiMoveInput,
} from './lib/move-edi';
export {
  allowButtonDraft,
  isReadyToBeSent,
  planAbandonCancelPostedMoves,
  planCancelPostedMoves,
  planEdiDocumentsOnCancel,
  planEdiDocumentsOnDraft,
  planEdiDocumentsOnPost,
} from './lib/move-edi';

export type { AttachmentUnlinkCheck, LinkedEdiFormat } from './lib/attachment';
export { checkGovernmentDocumentUnlink } from './lib/attachment';

export type { MailAttachmentRef } from './lib/move-send';
export { getMailAttachmentFromDoc } from './lib/move-send';

export type { InvoiceReportEmbeddingInput } from './lib/invoice-report';
export { shouldEmbedEdiAttachments } from './lib/invoice-report';

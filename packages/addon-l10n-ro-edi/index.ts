// Public entry point: pure ports of Odoo 20 l10n_ro_edi behavior (the CIUS-RO
// UBL node values, SPV constraints, E-Factura state and message decisions,
// request values, ANAF OAuth tokens, partner routing and the fetch wizard).
// Implementation lives in lib/ and is private (packages/README.md). The HTTP
// clients, XML/ZIP parsing, ORM models, attachments, PDF generation, crons,
// controllers, data files and views are not ported; docs/diff/l10n-ro-edi.md
// maps every method to ported, gap or out of scope.

export {
  CIUS_RO_CUSTOMIZATION_ID,
  DEFAULT_VAT,
  HOLDING_DAYS,
  RO_EDI_DOCUMENT_STATES,
  RO_EDI_MOVE_STATES,
  SECTOR_RO_CODES,
} from './lib/constants';
export type { RoEdiDocumentState, RoEdiState } from './lib/constants';

export {
  additionalIdentifier,
  formatSectorRo,
  getCustomerVat,
  hasVat,
  isAlphaPrefix,
  taxSchemeId,
} from './lib/vat';
export type { CiusroPartnerRef } from './lib/vat';

export {
  getCiusroPartnerAddressNode,
  getCustomerPartyLegalEntityNodes,
  getCustomerPartyTaxSchemeNodes,
  getSupplierPartyLegalEntityNodes,
  getSupplierPartyTaxSchemeNodes,
} from './lib/parties';
export type { CiusroAddressRef } from './lib/parties';

export {
  cleanImportPartnerVals,
  exportInvoiceFilename,
  getCiusroImportFileType,
  getDocumentTypeCodeNode,
  setCustomizationId,
  setLineItemCommodityClassification,
  truncateItemNameDescription,
  truncateNote,
} from './lib/document';
export type { ImportPartnerVals } from './lib/document';

export { getCiusroInvoiceConstraints } from './lib/constraints';
export type { CiusroConstraintPartner, CiusroConstraintsInput } from './lib/constraints';

export {
  computeRoEdiState,
  computeShowFetchStatusButton,
  computeShowResetToDraftButton,
} from './lib/edi-state';
export type { FetchStatusInput, ResetToDraftInput, RoEdiDocumentRef } from './lib/edi-state';

export {
  PRE_SEND_ERROR_MESSAGES,
  applyRoEdiFormatBeforeRender,
  computeExtraEdiCheckboxes,
  getDefaultExtraEdis,
  getPreSendErrors,
  getWaitingMovesAlert,
  isRoEdiApplicable,
  planSendInvoiceResult,
  selectInvoiceXmlData,
} from './lib/send';
export type {
  ExtraEdiCheckbox,
  ExtraEdiCheckboxesInput,
  InvoiceXmlInput,
  InvoiceXmlSelection,
  PreSendErrorCode,
  PreSendInput,
  RoEdiApplicableInput,
  SendInvoicePlan,
  SendInvoiceResult,
  WaitingMovesAlert,
} from './lib/send';

export {
  HELD_REFUSAL_MESSAGE,
  planFetchSentDocument,
  shouldRefuseHeldInvoice,
} from './lib/fetch-documents';
export type {
  DownloadAnswer,
  DownloadInvoice,
  DownloadSignature,
  FetchSentDocumentInput,
  FetchSentDocumentPlan,
  FetchStatusResult,
  HeldInvoiceInput,
  RefusedOrValidatedDocument,
} from './lib/fetch-documents';

export { planAcceptedMessages, planRefusedMessages } from './lib/message-plans';
export type {
  AcceptedDocumentCreate,
  AcceptedMessagesPlan,
  RefusedDocumentCreate,
  RefusedMessagesPlan,
  RoEdiDocumentStateRef,
  RoInvoiceRef,
} from './lib/message-plans';

export { planReceivedBills } from './lib/bills';
export type {
  BillRef,
  ReceivedBillMatch,
  ReceivedBillsPlan,
  SpvInvoiceAnswer,
  SpvMessage,
  SpvMessageAnswer,
} from './lib/bills';

export {
  buildDownloadAnswerParams,
  buildEfacturaRequest,
  buildFetchStatusParams,
  buildSendInvoiceParams,
  buildSynchronizeParams,
  buildXmlToPdfParams,
  getEfacturaJsonError,
  getEfacturaMethod,
  getEfacturaResponseError,
  getEfacturaStatusError,
  getEfacturaUrl,
} from './lib/requests';
export type {
  EfacturaEndpoint,
  EfacturaMethod,
  EfacturaRequest,
  EfacturaRequestInput,
} from './lib/requests';

export {
  ANAF_AUTHORIZE_URL,
  ANAF_TOKEN_URL,
  addYears,
  buildAnafAuthorizationUrl,
  buildAuthorizationCodeTokenRequest,
  buildRefreshTokenRequest,
  decodeJwtPayload,
  getCallbackUrl,
  parseTokenResponse,
} from './lib/token';
export type {
  AuthorizationCodeTokenInput,
  AuthorizationUrlInput,
  RefreshTokenInput,
  TokenResponseInput,
  TokenResponsePlan,
} from './lib/token';

export {
  SPV_DOWNLOAD_NAMESPACES,
  SPV_HEADER_NAMESPACE,
  SPV_SIGNATURE_NAMESPACE,
  SPV_STATUS_NAMESPACE,
  classifySpvMessages,
} from './lib/spv-messages';
export type { SpvMessageType, SpvMessagesByType, SpvRawMessage } from './lib/spv-messages';

export {
  RO_TIN1_NATURAL_PERSON,
  RO_TIN2_NATURAL_PERSON,
  computeRoPartnerIsCompany,
  getCiusroEdiBuilder,
  getCiusroUblFormatsInfo,
  getPreferredRoutingIdentifierVals,
  splitVatRo,
} from './lib/partner';
export type { PreferredRoutingInput, RoIsCompanyInput, RoutingIdentifierVals } from './lib/partner';

export { cpvDisplayName } from './lib/cpv';

export {
  checkFetchInvoicesStartDate,
  computeFetchInvoicesNbDays,
  downloadAttachmentAction,
  fetchInvoicesFromDateAction,
  generateTokenAction,
  openFetchInvoicesWizardAction,
} from './lib/wizard';

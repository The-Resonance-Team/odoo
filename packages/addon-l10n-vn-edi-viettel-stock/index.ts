/**
 * Public entry point of the Vietnam delivery e-invoicing port
 * (`l10n_vn_edi_viettel_stock`). Implementation is private under lib/
 * (packages/README.md).
 *
 * The package ports pure, DB-free behavior only: the picking EDI computes,
 * the transfer-note JSON values, the SInvoice configuration and required-field
 * validation, the send/file-fetch decisions and the wizard values. ORM fields,
 * recordsets, HTTP calls, ir.attachment handling, views, security and
 * translations are out of scope; see
 * docs/diff/l10n-vn-edi-viettel-stock.md.
 */

export { formatDate, formatPhoneNumber } from './lib/format';

export { computePickingSymbol, showSendButton } from './lib/picking';
export type {
  ComputePickingSymbolInput,
  PickingLocationRef,
  PickingTypeRef,
  ShowSendButtonInput,
} from './lib/picking';

export { checkConfiguration } from './lib/configuration';
export type { ConfigurationInput, ConfigurationSymbol } from './lib/configuration';

export { computeTotalPrice, computeUnitPrice } from './lib/stock-move';
export type { TotalPriceInput } from './lib/stock-move';

export { generateTransferNoteJson } from './lib/transfer-note';
export type {
  BuyerDetails,
  BuyerInformation,
  BuyerNotGetInvoice,
  GeneralInvoiceInfo,
  ItemInformation,
  Metadata,
  PaymentInformation,
  SellerInformation,
  TaxBreakdown,
  TransferNoteCompany,
  TransferNoteFieldLine,
  TransferNoteInput,
  TransferNoteJson,
  TransferNoteMove,
  TransferNotePartner,
  TransferNoteSymbol,
} from './lib/transfer-note-types';

export {
  lookupInvoiceData,
  planTransferNoteSend,
  sentTransferNoteValues,
  transferNoteErrorMessage,
} from './lib/send';
export type { InvoiceLookup, SentTransferNoteValues, TransferNoteSendPlan } from './lib/send';

export {
  accessTokenFetchError,
  fetchFilesGuard,
  pdfFileFromResponse,
  planFetchedAttachments,
  publicFetchFilesError,
  transferNoteFileErrorBody,
  xmlFileFromZipResponse,
} from './lib/files';
export type {
  AttachmentData,
  FetchedAttachmentsPlan,
  FetchFilesError,
  FileResult,
  PdfAttachment,
  XmlAttachment,
  XmlExtraction,
} from './lib/files';

export {
  requiredTemplateFieldsError,
  sendToSinvoiceAction,
  sinvoiceJsonFileName,
  templateFieldLines,
  transferNoteDefaults,
} from './lib/wizard';
export type {
  SendToSinvoiceAction,
  SinvoiceCustomField,
  TemplateFieldValue,
  TransferNoteDefaultInput,
} from './lib/wizard';

// Public entry point: pure ports of Odoo 20 l10n_rs_edi behavior (the
// Serbian UBL 2.1 node contributions, VAT split and party identifiers,
// account.move compute decisions, eFaktura request/response handling, send
// options, submission plan and the send wizard onchange). Implementation
// lives in lib/ and is private (packages/README.md). The XML writer, HTTP
// client, ORM fields, views, data and reports are not ported;
// docs/diff/l10n-rs-edi.md maps every method to ported, gap or out of scope.

export type { RsEdiErrorCode } from './lib/errors';
export {
  PUBLIC_FUNDS_ID_ERROR,
  REGISTRATION_NUMBER_ERROR,
  RsEdiError,
  validatePublicFundsId,
  validateRegistrationNumber,
} from './lib/errors';

export type {
  RsPartyNodeInput,
  RsPartyNodeOverrides,
  SplitVatResult,
  XmlTextNode,
} from './lib/vat';
export { rsPartyNodeOverrides, splitRsVat, splitVat } from './lib/vat';

export type {
  RsBillingReference,
  RsInvoiceHeaderInput,
  RsInvoiceHeaderNodes,
  RsInvoicePeriodEntry,
  XmlNode,
} from './lib/ubl';
export {
  RS_CUSTOMIZATION_ID,
  applyRsLineUnitCode,
  getRsCustomizationId,
  rsInvoiceHeaderNodes,
  rsLineUnitCode,
} from './lib/ubl';

export type { RsEdiAttachmentValues, RsEdiAttachmentValuesInput, RsEdiState } from './lib/move';
export {
  computeRsEdiIsEligible,
  computeRsTaxDateObligationsCode,
  computeShowDeliveryDate,
  computeShowResetToDraftButton,
  isSaleDocument,
  needsRsEdiUuid,
  rsEdiAttachmentValues,
  rsEdiDraftResetValues,
  rsEdiXmlAttachmentName,
} from './lib/move';

export type {
  EfakturaHeaders,
  EfakturaMoveValues,
  EfakturaRequestParams,
  EfakturaResponseInput,
  EfakturaResponseInterpretation,
} from './lib/efaktura';
export {
  DEMO_EFAKTURA_URL,
  EFAKTURA_URL,
  efakturaHeaders,
  efakturaRequestParams,
  efakturaUrl,
  interpretEfakturaResponse,
} from './lib/efaktura';

export type {
  ExtraEdiCheckbox,
  ExtraEdiCheckboxes,
  ExtraEdiOption,
  RsEdiErrorPayload,
  RsEdiExtraEdiOptions,
  RsEdiSubmissionPlan,
} from './lib/send';
export {
  applyRsEdiCheckboxOnchange,
  getRsExtraEdiOptions,
  isRsEdiApplicable,
  planRsEdiSubmission,
  rsEdiApiKeyMissingError,
  rsEdiSubmissionError,
} from './lib/send';

// Public entry point: pure ports of Odoo 20 l10n_es_edi_verifactu behavior -- record
// identifiers, JSON record rendering (operation, amounts, chaining, fingerprint),
// validation, batching and AEAT response parsing, state decisions and the account.move /
// account.tax integration decisions. Implementation lives in lib/ and is private
// (packages/README.md). The SOAP/HTTP transport, ORM wiring, views, reports and data
// loading are not ported; docs/diff/l10n-es-edi-verifactu.md maps every method.

export type {
  DocumentDict,
  PartnerIdValues,
  RecordIdentifier,
  TaxDetail,
  TaxDetails,
  TaxGroupingKey,
  VerifactuDocumentState,
  VerifactuDocumentType,
  VerifactuMoveState,
  VerifactuMoveType,
} from './lib/types';

export {
  formatDateType,
  isoDateTimeWithOffset,
  removeNoneAndFalse,
  roundFormatNumber2,
} from './lib/format';

export type { FingerprintRenderVals } from './lib/fingerprint';
export { databaseIdentifier, fingerprint, sha256Upper } from './lib/fingerprint';

export {
  attachmentFilename,
  extractRecordIdentifiers,
  extractRecordKey,
  parseDocumentJson,
  recordKey,
  recordTypeOf,
} from './lib/record';

export type {
  SistemaInformatico,
  SistemaInformaticoInput,
  VerifactuEndpoints,
} from './lib/sistema';
export {
  VERIFACTU_VERSION,
  documentObligadoPartner,
  renderSistemaInformatico,
  verifactuEndpoints,
} from './lib/sistema';

export type { OperationVals } from './lib/operation';
export { renderOperation } from './lib/operation';

export type { DetalleDesglose, MonetaryRenderVals, MonetaryVals } from './lib/monetary';
export { renderMonetaryAmounts } from './lib/monetary';

export type {
  PreviousSubmissionsVals,
  RenderOptions,
  RenderRecordVals,
  RenderValsInput,
} from './lib/render';
export {
  renderPreviousSubmissions,
  renderVals,
  updateRenderValsWithChainingInfo,
} from './lib/render';

export type {
  MoveWarning,
  MoveWarningInput,
  VerifactuDocumentLike,
  WarningLevel,
} from './lib/state';
export {
  allowsResetToDraft,
  documentState,
  filterWaiting,
  isWaiting,
  lastDocument,
  moveWarning,
  rejectedCountsByJournal,
} from './lib/state';

export type { MoveInfo, MoveInfoInput } from './lib/move';
export {
  displaySendButton,
  dropsMoveTypeConstraint,
  getMoveInfo,
  isEsVerifactuApplicable,
  moveSign,
  obligadoPartner,
  requiredInProd,
  reverseMoveInvoiceType,
  reverseWizardInvoiceType,
  taxApplicabilityForMove,
  verifactuMoveType,
} from './lib/move';

export { qrCodeImgUrl, quotePlus, urlEncode } from './lib/qr';

export { isNifLengthValid, isSpanishFiscalCountry, verifactuPartnerValues } from './lib/partner';

export {
  VERIFACTU_REGIME_CODES_IGIC,
  VERIFACTU_REGIME_CODES_IVA,
  VERIFACTU_SHARED_CODES,
  availableRegimeCodes,
  validClaveRegimen,
} from './lib/const';

export type {
  AeatRegistrationResponse,
  BatchDict,
  DocumentResponseInput,
  DocumentResponsePlan,
  ParsedRegistrationResponse,
  RegistrationDuplicate,
  RegistrationRecordInfo,
} from './lib/batch';
export {
  AEAT_ERROR_TITLE,
  BATCH_LIMIT,
  DUPLICATE_STATE_MAP,
  GENERIC_ERROR_TITLE,
  RECORD_NOT_FOUND_ERROR,
  REGISTRATION_STATE_MAP,
  batchDict,
  batchSendCheck,
  hasBatchIncident,
  nextBatchTime,
  parseRegistrationResponse,
  resolveDocumentResponse,
  shouldCancelMoveAfterSending,
} from './lib/batch';

export type {
  BatchDocument,
  BatchTriggerPlan,
  IssuerBatchInput,
  SendBatchResult,
} from './lib/trigger';
export { planNextBatch } from './lib/trigger';

export type {
  TaxDetailsContext,
  VerifactuBaseLine,
  VerifactuTax,
  VerifactuTaxData,
} from './lib/tax';
export {
  MAIN_TAX_TYPES,
  SUJETO_TAX_TYPES,
  applicabilityNameMap,
  applicabilityOrOther,
  baseLineFilter,
  taxDetailsGroupingFunction,
  totalGroupingFunction,
  verifactuRegimeCodeLabels,
} from './lib/tax';

export type { CheckRecordValuesInput, VerifactuError, VerifactuErrorCode } from './lib/validate';
export { checkRecordValues } from './lib/validate';

// Public entry point: pure ports of Odoo 20 l10n_ro_edi_stock behavior (the
// eTransport selection values, document mapping, visibility computes, partner
// and route values, data validation, ANAF payload values, ANAF request and
// response values, and the send/fetch outcome plans). Implementation lives in
// lib/ and is private (packages/README.md). The ORM models, stored fields,
// HTTP client, QWeb rendering, attachments, chatter, views, reports, assets
// and data files are not ported; docs/diff/l10n-ro-edi-stock.md maps every
// method to ported, gap or out of scope.

export {
  DOCUMENT_STATES,
  ETRANSPORT_URLS,
  EU_COUNTRY_VAT,
  LOCATION_TYPES,
  LOCATION_TYPE_MAP,
  OPERATION_SCOPES,
  OPERATION_TYPES,
  OPERATION_TYPE_TO_ALLOWED_SCOPE_CODES,
  SCHEMATRON_ERROR_ID_PATTERN,
} from './lib/constants';
export type {
  EtransportEnvironment,
  LocationSide,
  LocationTypeCode,
  OperationScopeCode,
  OperationTypeCode,
  SelectionEntry,
  StockDocumentState,
} from './lib/constants';

export { BORDER_CROSSING_POINTS, CUSTOMS_OFFICES, STATE_CODES } from './lib/static-data';

export {
  availableLocationTypes,
  availableOperationScopes,
  defaultLocationTypes,
  resetVariableSelectionFields,
} from './lib/operations';
export type { DefaultLocationTypes, VariableSelectionReset } from './lib/operations';

export {
  computeCurrentDocumentState,
  computeCurrentDocumentUit,
  formatDocumentMessage,
  getAllDocuments,
  getCurrentDocument,
  getLastDocument,
  planSentDocument,
  planSendingFailedDocument,
  planValidatedDocument,
  sortDocuments,
} from './lib/documents';
export type {
  CurrentDocumentInput,
  RoStockDocumentRef,
  StockDocumentCreateValues,
  StockDocumentFailedInput,
  StockDocumentXmlInput,
} from './lib/documents';

export {
  computeBatchEnable,
  computeBatchEnableAmend,
  computeBatchEnableSend,
  computeEnableFetch,
  computeFieldsReadonly,
  computePickingEnable,
  computePickingEnableAmend,
  computePickingEnableSend,
} from './lib/enable';
export type {
  BatchEnableInput,
  EnableAmendInput,
  EnableFetchInput,
  EnableSendInput,
  PickingEnableInput,
} from './lib/enable';

export {
  commercialPartnerOf,
  getCod,
  getCommercialPartner,
  getCountryCode,
  getRoutePartner,
  getStateCode,
  hasVat,
} from './lib/partners';
export type {
  CommercialPartnerInput,
  PartnerRef,
  RouteMoveRef,
  RoutePartnerInput,
  WarehousePickingTypeRef,
} from './lib/partners';

export {
  carrierFilterEnabled,
  checkBatchConsistency,
  validateCarrier,
  validateEtransportData,
  validateFetchData,
} from './lib/validation';
export type {
  BatchConsistencyInput,
  CarrierFilterInput,
  CarrierRef,
  EtransportValidationInput,
  FetchValidationInput,
  MoveLineProductRef,
} from './lib/validation';

export { getGrossWeight, getTemplateData } from './lib/template';
export type {
  EtransportDocumentData,
  EtransportGoodsLine,
  EtransportLocationAddress,
  EtransportLocationData,
  EtransportNotificare,
  EtransportPartnerData,
  EtransportTemplateData,
  EtransportTemplateValues,
  EtransportTransportData,
  TemplateInput,
  TemplateMoveLineRef,
  TemplateMoveRef,
  TemplateProductRef,
} from './lib/template';

export {
  buildEtransportRequest,
  buildStatusRequest,
  buildUploadRequest,
  cleanupErrors,
  cleanupSchematronError,
  getEtransportUrl,
  getStatusEndpoint,
  getUploadEndpoint,
  interpretEtransportResponse,
} from './lib/etransport-api';
export type {
  EtransportCompanyRef,
  EtransportMethod,
  EtransportRequest,
  EtransportRequestInput,
  EtransportResponse,
  EtransportResponseInput,
} from './lib/etransport-api';

export { getSendType, planFetchOutcome, planSendOutcome } from './lib/send-plan';
export type {
  FetchContent,
  FetchPlan,
  FetchPlanInput,
  SendPlan,
  SendPlanInput,
  SendType,
  SendVariant,
  UploadContent,
  ValidatedDocumentSnapshot,
} from './lib/send-plan';

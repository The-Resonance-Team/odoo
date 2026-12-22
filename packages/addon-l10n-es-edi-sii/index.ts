/**
 * Public entry point of the SII (Suministro de Libros) localization port.
 *
 * Pure Odoo 20 behavior only: payload builders, validators, export and state
 * decisions, domains and Spanish identification helpers. The ORM, SOAP/zeep
 * transport, certificates, views and reports stay out of scope; see
 * docs/diff/l10n-es-edi-sii.md.
 */
export { invoiceInfo, invoicesInfo } from './lib/invoice-info';
export type {
  SiiContraparte,
  SiiIdFactura,
  SiiInvoiceInfo,
  SiiInvoiceNode,
} from './lib/invoice-info';
export { flattenTaxes, invoiceTaxDetailsInfo } from './lib/taxes';
export type {
  SiiExentaDetail,
  SiiTaxDetailsInfo,
  SiiTaxDetailsOptions,
  SiiTaxDetailsResult,
  SiiTaxDetailsTotals,
  SiiTaxGroupingKey,
  SiiVatDetail,
} from './lib/tax-details-types';
export {
  additionalIdentifierType,
  EUROPE_COUNTRY_CODES,
  hasSpanishIdentification,
  isForeignPartner,
  partnerHasVat,
  partnerInfo,
  stripSpanishVat,
} from './lib/partner';
export type { PartnerInfoOptions, SiiIdOtro, SiiPartnerInfo } from './lib/partner';
export { regimeCodeAeat } from './lib/regime';
export {
  addDays,
  formatSiiDate,
  getQuarterNumber,
  sameSiiDay,
  siiDateParts,
  siiPeriod,
} from './lib/dates';
export type { SiiDateParts } from './lib/dates';
export { isInvoice, isOutbound, isPurchaseDocument, isRefund, isSaleDocument } from './lib/move';
export { checkMoveConfiguration } from './lib/configuration';
export type { SiiConfigurationInput } from './lib/configuration';
export {
  EU_VAT_COUNTRY_CODES,
  EU_VAT_EXCLUDE_STATE_CODES,
  hasRegistrationCsv,
  isDraftDisabled,
  isEdiRequired,
  needsCancelRequest,
  requestCancelSendsSii,
  showResetToDraft,
  siiExtraEdiApplicability,
} from './lib/requirement';
export type { SiiRequirementInput } from './lib/requirement';
export { documentStateForResponse, moveSiiState } from './lib/state';
export type {
  SiiDocumentSummary,
  SiiDocumentUpdate,
  SiiMoveStateInfo,
  SiiResponseOutcome,
} from './lib/state';
export {
  AEAT_BASE_URL,
  AEAT_TEST_BASE_URL,
  BIZKAIA_BASE_URL,
  BIZKAIA_TEST_BASE_URL,
  GIPUZKOA_BASE_URL,
  GIPUZKOA_TEST_BASE_URL,
  NAVARRA_ADDRESS,
  NAVARRA_BASE_URL,
  NAVARRA_TEST_ADDRESS,
  agencyAddress,
  agencyConnection,
  attachmentName,
  communicationType,
  webServiceHeader,
} from './lib/document';
export type { SiiAgencyConnection, SiiWebServiceHeader } from './lib/document';
export { htmlEscape, processSiiResponse } from './lib/response';
export type { SiiResponse, SiiResponseDocument, SiiResponseLine } from './lib/response';
export {
  companyDomain,
  dashboardDateLabel,
  isSiiJournal,
  siiDashboardData,
  siiKanbanState,
  siiOpenPendingAction,
  siiPendingDomain,
  siiStateColor,
  siiUrgencyDate,
} from './lib/dashboard';
export type { SiiDomain, SiiJournal, SiiKanbanState, SiiPendingDomainInput } from './lib/dashboard';
export {
  batchChunks,
  filterMovesToProcess,
  groupMovesForSii,
  SII_MAX_BATCH_SIZE,
} from './lib/batch';
export type { SiiBatchMove } from './lib/batch';
export type {
  SiiCompany,
  SiiDateLike,
  SiiDocumentState,
  SiiInvoice,
  SiiInvoiceLine,
  SiiMoveState,
  SiiMoveType,
  SiiPartner,
  SiiTax,
  SiiTaxAgency,
  SiiTaxGroup,
  SiiTaxMeta,
  SiiTaxOrGroup,
  SiiTaxType,
} from './lib/types';

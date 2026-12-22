/**
 * Public Declaration of Intent entry point (l10n_it_edi_doi).
 * Implementation is private under lib/ (packages/README.md).
 *
 * Odoo 20 recordset computes are reduced to pure decisions over plain values;
 * the ORM, views, reports and the HTTP/FatturaPA pipeline stay in the ledger.
 * See docs/diff/l10n-it-edi-doi.md for the per-method mapping.
 */
export type {
  DoiCurrencyRef,
  DoiDeclarationRecord,
  DoiDomainItem,
  DoiNamedRef,
  DoiState,
  DoiTaxRef,
} from './lib/types';
export {
  buildThresholdWarningMessage,
  computeInvoiced,
  computeNotYetInvoiced,
  computeRemaining,
  declarationDisplayName,
  DOI_STATES,
  validDeclarationDomain,
} from './lib/declaration';
export type {
  DoiDocumentAmount,
  ThresholdWarningInput,
  ValidDeclarationLookup,
} from './lib/declaration';
export { getValidityErrors, getValidityWarnings } from './lib/validity';
export type { ValidityWarningsInput } from './lib/validity';
export { nextDeclarationState } from './lib/state';
export type { DoiStateAction } from './lib/state';
export {
  declarationFiscalPosition,
  moveDirectionSign,
  moveDoiAmount,
  moveDoiDate,
  moveDoiUse,
  movePostErrors,
  SALE_MOVE_TYPES,
  selectDeclaration,
} from './lib/move';
export type { DeclarationSelectionInput, DoiAmountLine, MovePostCheckInput } from './lib/move';
export {
  prepareInvoiceDeclarationId,
  saleOrderAmountNotYetInvoiced,
  saleOrderConfigurationErrors,
  saleOrderDoiDate,
  saleOrderDoiUse,
} from './lib/sale-order';
export type {
  AmountNotYetInvoicedInput,
  DoiSaleOrder,
  DoiSaleOrderLine,
  SaleOrderConfigurationInput,
} from './lib/sale-order';
export { copyDeclarationValues } from './lib/copy';
export type { DeclarationCopyValues } from './lib/copy';
export { composeDoiWarning, moveDoiWarning, saleOrderDoiWarning } from './lib/warnings';
export type {
  DoiWarningInvoiceLine,
  DoiWarningSaleLine,
  MoveDoiWarningInput,
  SaleOrderDoiWarningInput,
} from './lib/warnings';
export {
  declarationInvoicesAction,
  declarationSaleOrdersAction,
  documentDeclarationAction,
  partnerDeclarationsAction,
} from './lib/actions';
export type { DoiWindowAction } from './lib/actions';
export {
  declarationFiscalPositionUnlinkError,
  declarationLinkedUnlinkError,
  declarationTaxUnlinkError,
  DOI_UNLINK_MESSAGES,
} from './lib/unlink';
export {
  chartTemplateCompanyDefaults,
  DOI_FISCAL_POSITION_TEMPLATE_VALUES,
  DOI_FISCAL_POSITION_XMLID,
  DOI_TAX_TEMPLATE_VALUES,
  DOI_TAX_XMLID,
} from './lib/template';
export { declarationLinePayload } from './lib/invoice-payload';
export type { DoiInvoiceLinePayload } from './lib/invoice-payload';

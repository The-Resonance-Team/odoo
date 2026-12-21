/**
 * Public Panama localization entry point: chart and tax definitions, chart
 * template defaults, and the pure partner/company helpers. Implementation is
 * private under lib/ (packages/README.md).
 */
export { PA_ACCOUNTS, PA_ACCOUNTS_BY_XMLID } from './lib/accounts';
export type { PaAccountRow } from './lib/accounts';
export { PA_TAX_GROUPS, PA_TAX_GROUPS_BY_XMLID } from './lib/tax-groups';
export type { PaTaxGroupRow } from './lib/tax-groups';
export { PA_TAXES, PA_TAXES_BY_XMLID, paTaxesByUse, paTaxesForFiscalPosition } from './lib/taxes';
export type { PaRepartitionLineRow, PaTaxRow } from './lib/taxes';
export { PA_FISCAL_POSITIONS, PA_FISCAL_POSITIONS_BY_XMLID } from './lib/fiscal-positions';
export type { PaFiscalPositionRow } from './lib/fiscal-positions';
export { PA_DOCUMENT_TYPES, PA_DOCUMENT_TYPES_BY_XMLID } from './lib/document-types';
export type { PaDocumentTypeRow } from './lib/document-types';
export { PA_DEPRECIATION_MODELS, PA_DEPRECIATION_MODELS_BY_XMLID } from './lib/depreciation';
export type { PaDepreciationModelRow } from './lib/depreciation';
export {
  PA_ADDRESS_FORMAT,
  PA_COUNTRY_CODE,
  PA_ENFORCE_CITIES,
  paAddressFieldOrder,
} from './lib/country';
export { paChartTemplateDefaults } from './lib/template-defaults';
export type {
  PaChartTemplateDefaults,
  PaTemplateDefaultValue,
  PaTemplateFieldValues,
  PaTemplateRefModel,
} from './lib/template-defaults';
export {
  PA_ADDITIONAL_IDENTIFIERS_METADATA,
  onchangePaCityId,
  onchangePaCorregimiento,
  paAllAdditionalIdentifiersMetadata,
  paCorregimientoDomain,
  paFormattingAddressFields,
} from './lib/partner';
export type {
  PaDomainLeaf,
  PaIdentifierMetadata,
  PaPartnerCityState,
  PaPartnerOnchangeResult,
} from './lib/partner';
export { paLocalizationUseDocuments } from './lib/company';
export type { PaLocalizationDocumentsState } from './lib/company';
export { PA_CONSTRAINT_MESSAGES, validatePaCities, validatePaCorregimientos } from './lib/city';
export type { PaCityCodeRow, PaConstraintViolation, PaCorregimientoCodeRow } from './lib/city';

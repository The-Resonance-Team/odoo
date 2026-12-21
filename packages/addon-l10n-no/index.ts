// Public entry point: pure ports of Odoo 20 l10n_no (Norway accounting) plus
// the Norway-specific rules of the base and account_edi_ubl_cii code it
// relies on. Implementation lives in lib/ and is private
// (packages/README.md). docs/diff/l10n-no.md maps every method to ported, gap
// or out of scope.

export type {
  NorwayAccountBundleRow,
  NorwayRepartitionBundleRow,
  NorwayTaxBundleRow,
  NorwayTaxGroupBundleRow,
  NorwayTranslatedText,
} from './lib/bundle';
export { NORWAY_ACCOUNTS, NORWAY_TAG_NAMES, NORWAY_TAXES, NORWAY_TAX_GROUPS } from './lib/bundle';

export type {
  NorwayReportColumn,
  NorwayReportExpression,
  NorwayReportFoldability,
  NorwayReportLine,
  NorwayReportReferences,
  NorwayTaxReport,
} from './lib/report';
export { NORWAY_TAX_REPORT } from './lib/report';

export type {
  NorwayChartTemplateDefaults,
  NorwayTemplateDefaultValue,
  NorwayTemplateFieldValues,
  NorwayTemplateRefModel,
} from './lib/template-defaults';
export { NorwayTemplateError, norwayChartTemplateDefaults } from './lib/template-defaults';

export { NorwayKidError, kidReference, luhnCheckDigit, luhnIsValid } from './lib/kid';

export { NorwayIdentifierError } from './lib/identifiers';
export {
  checkVatNo,
  deduceNoEnFromVat,
  isValidMva,
  isValidOrgNr,
  normalizeNorwayVatForUbl,
  normalizeOrgNr,
} from './lib/identifiers';

export type { NorwayAdditionalIdentifiers } from './lib/partner';
export { bronnoysundNumber, deduceCountryCode, setBronnoysundNumber } from './lib/partner';

export type { NorwayUblPartyTaxSchemeNode } from './lib/ubl-export';
export {
  NO_R_001_MESSAGE,
  norwaySupplierTaxSchemeNode,
  norwaySupplierVatConstraint,
} from './lib/ubl-export';

export {
  NORWAY_INVOICE_REFERENCE_LABEL,
  NORWAY_INVOICE_REFERENCE_MODEL,
  invoiceReferenceModelOnDelete,
} from './lib/journal';

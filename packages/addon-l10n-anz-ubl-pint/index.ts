// Public entry point: pure port of Odoo 20's l10n_anz_ubl_pint, the Australia
// & New Zealand specialization of the Peppol PINT billing builder.
// Implementation lives in lib/ and is private (packages/README.md); the XML
// writer, the import pipeline against the ORM, the views, the reports and the
// uninstall hook are not ported. docs/diff/l10n-anz-ubl-pint.md maps every
// Odoo method to ported, gap or out of scope.

export {
  ANZ_TAX_CATEGORIES,
  PINT_ANZ_CUSTOMIZATION_ID,
  PINT_ANZ_PROFILE_ID,
} from './lib/constants';

export { pintAnzCustomizationId, pintAnzExportInvoiceFilename } from './lib/filename';
export type { PintAnzProcessType } from './lib/filename';

export { pintAnzCustomizationIdNode, pintAnzProfileIdNode } from './lib/header-nodes';

export { pintAnzTaxCategoryGroupingKey } from './lib/tax-category';
export type { PintAnzTaxCategoryOptions } from './lib/tax-category';

export { partnerHasVat, pintAnzPartyLegalEntityNodes } from './lib/party';
export type { PintAnzPartyLegalEntityInput, PintAnzRoutingIdentifier } from './lib/party';

export { pintAnzExportInvoiceConstraints } from './lib/constraints';
export type {
  PintAnzConstraintInput,
  PintConstraintPartner,
  PintTaxSubtotalRef,
} from './lib/constraints';

export { classifyPintAnzImportFileType } from './lib/import-file-type';
export type { PintAnzImportFileType } from './lib/import-file-type';

export { pintAnzEdiBuilderFormat, pintAnzFormatsInfo } from './lib/partner';
export type { PintAnzEdiBuilderFormat } from './lib/partner';

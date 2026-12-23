// Public entry point: pure port of Odoo 20's l10n_my_ubl_pint, the Malaysian
// specialization of the Peppol PINT billing builder (account.edi.xml.pint_my)
// on top of account_edi_ubl_cii. Implementation lives in lib/ and is private
// (packages/README.md); the XML writer, the import pipeline against the ORM,
// views, reports and the uninstall hook are not ported.
// docs/diff/l10n-my-ubl-pint.md maps every Odoo method to ported, gap or out
// of scope.

export {
  PINT_MY_BUILDER,
  PINT_MY_CUSTOMIZATION_ID,
  PINT_MY_EDI_FORMAT,
  PINT_MY_PROFILE_ID,
} from './lib/constants';

export { pintMyCustomizationId, pintMyExportInvoiceFilename } from './lib/filename';
export type { PintMyProcessType } from './lib/filename';

export { pintMyCustomizationIdNode, pintMyProfileIdNode } from './lib/header-nodes';

export { pintMyTaxCategoryGroupingKey } from './lib/tax-category';
export type {
  PintMySupplierRef,
  PintMyTaxCategoryCode,
  PintMyTaxCategoryContext,
  PintMyTaxCategoryGroupingKey,
  PintMyTaxDataRef,
  PintMyTaxRef,
} from './lib/tax-category';

export { pintMyTaxTotalNodes } from './lib/tax-total';
export type { PintMyCurrency } from './lib/tax-total';

export { pintMyPartyTaxSchemeNodes, pintMySupplierTaxSchemeNode } from './lib/party';
export type { PintMyTaxSchemePartner } from './lib/party';

export { pintMyExportInvoiceConstraints } from './lib/constraints';
export type { PintMyConstraintInput } from './lib/constraints';

export { classifyPintMyImportFileType } from './lib/import-file-type';
export type { PintMyImportFileType } from './lib/import-file-type';

export { pintMyImportCustomerValues } from './lib/import-customer';
export type {
  PintMyImportCustomerInput,
  PintMyImportCustomerValues,
  PintMyXmlNode,
  PintMyXmlTree,
} from './lib/import-customer';

export { pintMyEdiBuilderFormat, pintMyFormatsInfo } from './lib/partner';
export type { PintMyEdiBuilderFormat } from './lib/partner';

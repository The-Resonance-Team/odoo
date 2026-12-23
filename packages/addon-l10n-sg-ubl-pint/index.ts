// Public entry point: pure port of Odoo 20's l10n_sg_ubl_pint, the Singapore
// specialization of the Peppol PINT billing builder (account.edi.xml.pint_sg)
// on top of account_edi_ubl_cii. Implementation lives in lib/ and is private
// (packages/README.md); the XML writer, the import pipeline against the ORM,
// views, reports and hooks are not ported. docs/diff/l10n-sg-ubl-pint.md maps
// every Odoo method to ported, gap or out of scope.

export {
  PINT_SG_BUILDER,
  PINT_SG_CUSTOMIZATION_ID,
  PINT_SG_EDI_FORMAT,
  PINT_SG_PEPPOL_MODULE,
  PINT_SG_PROFILE_ID,
} from './lib/constants';

export {
  SG_GST_CODES_REQUIRING_ADDRESS,
  SG_TAX_CATEGORIES,
  isSgTaxCategory,
  sgRequiresSellerAddress,
} from './lib/tax-category';

export { pintSgCustomizationId, pintSgExportInvoiceFilename } from './lib/filename';
export type { PintSgProcessType } from './lib/filename';

export { pintSgAddInvoiceHeaderNodes, pintSgCustomizationIdNode } from './lib/header-nodes';
export type { PintSgHeaderInvoice } from './lib/header-nodes';

export { pintSgInvoiceUuid } from './lib/uuid';

export { pintSgExportInvoiceConstraintsNew } from './lib/constraints';
export type { PintSgConstraintInput, PintSgSupplierRef } from './lib/constraints';

export { classifyPintSgImportFileType } from './lib/import-file-type';
export type { PintSgImportFileType } from './lib/import-file-type';

export { pintSgEdiBuilderFormat, pintSgFormatsInfo } from './lib/partner';
export type { PintSgEdiBuilderFormat } from './lib/partner';

export { PINT_SG_DOCUMENT_TYPES, addPintSgDocumentTypes } from './lib/company';

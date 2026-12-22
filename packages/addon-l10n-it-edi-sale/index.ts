/**
 * Public Italian sale e-invoicing entry point (l10n_it_edi_sale).
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  ORIGIN_DOCUMENT_TYPES,
  prepareInvoiceOriginValues,
  prepareInvoiceValues,
} from './lib/origin-document';
export type {
  ItInvoiceOriginValues,
  ItPreparedInvoiceValues,
  ItSaleOrderOriginInput,
  OriginDocumentType,
} from './lib/origin-document';
export { computeSaleOrderPartnerPa, isPublicAdministration } from './lib/partner-pa';
export type { ItPaPartnerInput } from './lib/partner-pa';

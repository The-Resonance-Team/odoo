// Public entry point: pure port of Odoo 20's l10n_ae_ubl_pint, the United
// Arab Emirates specialization of the Peppol PINT billing builder.
// Implementation lives in lib/ and is private (packages/README.md); the XML
// writer, the ORM computes, the Peppol send pipeline, the import pipeline,
// the views, reports and hooks are not ported. docs/diff/l10n-ae-ubl-pint.md
// maps every Odoo method to ported, gap or out of scope.

export {
  AE_BILLING_FREQUENCY_SELECTION,
  AE_COUNTRY_SUBENTITY_CODES,
  AE_CREDIT_NOTE_REASONS,
  AE_EXEMPTION_REASON_CODES,
  AE_GOODS_SERVICE_TYPE_SELECTION,
  AE_PINT_DOCUMENT_TYPES,
  AE_REGISTRATION_IDENTIFIER_TYPES,
  AE_TAX_CATEGORY_CODES,
  AE_TRANSACTION_TYPE_SELECTION,
} from './lib/constants';

export type { AeError, AeErrorLevel } from './lib/errors';

export {
  computeAeTransactionTypeCodes,
  getAeFlagsCode,
  getAeTransactionTypeCodes,
  hasAeTransactionType,
} from './lib/transaction-type';
export type { AeTransactionTypeComputeInput } from './lib/transaction-type';

export { pintAeExportInvoiceFilename } from './lib/filename';

export { getAeAvailableTaxCategoryCodes, getAeAvailableTaxExemptionReasonCodes } from './lib/tax';

export { addAePintDocumentTypes } from './lib/company';

export {
  getAeCountrySubentity,
  getAeCustomerPartyIdentificationNodes,
  getAeCustomerTaxSchemeNodes,
  getAePartnerAddressNode,
  getAePartnerErrors,
  getAePartyLegalEntityNodes,
  getAeSupplierTaxSchemeNodes,
} from './lib/partner';
export type { AeAddressPartner, AeRegistrationPartner, AeRoutingPartner } from './lib/partner';

export { getAeItemType, getAeLineErrors, getAeLineItemValues } from './lib/product';
export type {
  AeLineErrorInput,
  AeLineItemProduct,
  AeLineItemValues,
  AeLineItemValuesInput,
  AeProductItemInput,
} from './lib/product';

export {
  computeAeInvoiceType,
  getAeMoveErrors,
  getAePaymentMeansDetails,
  getAePrecedingInvoices,
  getAePredefinedBuyerEndpoint,
  getAeUuid,
  isAeCreditNote,
  isAeForeignFiscalPosition,
  isAeSentByPeppol,
} from './lib/move';
export type {
  AeFiscalPosition,
  AeInvoiceTypeInput,
  AeMoveErrorInput,
  AeNamedMove,
  AePaymentMeans,
  AePrecedingInvoicesInput,
  AePredefinedBuyerEndpointInput,
} from './lib/move';

export {
  canExportAeSelfbilling,
  getAeBillingReferenceNodes,
  getAeBuyerCustomerPartyNode,
  getAeDocumentTypeCode,
  getAeEndpointIdNode,
  getAeOrderReferenceNode,
  getAePaymentMeansNodes,
  getAeProfileExecutionId,
  getAeSellerSupplierPartyNode,
  pintAeCreditNoteTypeCodeNode,
  pintAeCustomizationId,
  pintAeCustomizationIdNode,
  pintAeInvoiceTypeCodeNode,
} from './lib/document-nodes';
export type {
  AeBillingReferenceInput,
  AeCreditNoteTypeCodeInput,
  AeInvoiceTypeCodeInput,
  AeOrderReferenceInput,
  AePaymentMeansInput,
  AeProcessType,
} from './lib/document-nodes';

export { getAeClassifiedTaxCategoryNode, getAeTaxCategoryNode } from './lib/tax-category-nodes';
export type { AeClassifiedTaxCategory } from './lib/tax-category-nodes';

export {
  getAeCreditNoteDocumentValues,
  getAeDeliveryNode,
  getAeInvoiceDocumentValues,
  getAeInvoicePeriodNode,
  getAeTaxExchangeRateNode,
} from './lib/document-values';
export type {
  AeCreditNoteDocumentValuesInput,
  AeInvoiceDocumentValuesInput,
  AeInvoicePeriodInput,
  AeInvoicePeriodLine,
  AeTaxExchangeRateInput,
} from './lib/document-values';

export { roundHalfEven } from './lib/numbers';

export {
  getAeBaseLineRecord,
  getAeCollapsedBaseLineGroupingKey,
  getAeCommodityClassificationNodes,
  getAeLegalMonetaryTotalNode,
  getAeLineClassificationKey,
  getAeLineIdNode,
  getAeLineItemNameDescriptionNode,
  getAeLinePriceExtensionNode,
  getAeLinePriceNode,
} from './lib/line-nodes';
export type {
  AeBaseLineRecordRef,
  AeCommodityClassificationInput,
  AeCommodityClassificationResult,
  AeLineClassification,
  AeLinePriceExtensionInput,
  AeLinePriceInput,
} from './lib/line-nodes';

export { classifyPintAeImportFileType } from './lib/import-file-type';
export type { PintAeImportFileType } from './lib/import-file-type';

export { getAeEdiBuilder, getAeFormatsInfo } from './lib/partner-format';
export type { UblCiiFormatInfo } from './lib/partner-format';

export { getAeDocumentNodeConstraints } from './lib/constraints';
export type { AeConstraintInput } from './lib/constraints';

export { getAeIncotermCodes, importAeDocumentValues } from './lib/import';
export type { AeImportDocumentValuesInput, AeImportDocumentValuesResult } from './lib/import';

export { getAeAlerts, isUnregisteredAePartner } from './lib/alerts';
export type { AeAlert, AeAlertsOptions } from './lib/alerts';

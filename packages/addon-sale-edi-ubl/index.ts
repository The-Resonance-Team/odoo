// Public entry point: pure ports of Odoo 20 sale_edi_ubl behavior (customer
// product references, product variant retrieval, the sale order UBL/BIS3
// export values and import decisions, and the sale.order EDI wiring).
// Implementation lives in lib/ and is private (packages/README.md). The XML
// writers, the QWeb templates, the ORM import pipeline, the views and the
// translations are not ported; docs/diff/sale_edi_ubl.md maps every method to
// ported, gap or out of scope.

export type { RecordId } from './lib/types';

export type { FieldSpec } from './lib/fields';
export {
  CUSTOMER_PRODUCT_REFERENCE_FIELDS,
  CUSTOMER_PRODUCT_REFERENCE_UNIQUE_CONSTRAINT,
  CUSTOMER_PRODUCT_REFERENCE_UNIQUE_ERROR,
  SALE_ORDER_LINE_EDI_FIELDS,
} from './lib/fields';

export type {
  CustomerProductReference,
  CustomerProductReferenceCandidate,
  CustomerProductReferencePlan,
  CustomerProductReferenceValues,
} from './lib/customer-product-reference';
export {
  findMatchingCustomerProductReference,
  findProductMatchingReference,
  isCustomerProductReferenceUnique,
  planCustomerProductReference,
} from './lib/customer-product-reference';

export type {
  ProductDomain,
  ProductRetrievalCriteria,
  ProductRetrievalCriterion,
  ProductSearchOrderEntry,
  ProductSearchStep,
  VariantSearchValues,
} from './lib/product-retrieval';
export {
  VARIANT_PRODUCT_SEARCH_STEPS,
  getProductDomainSearchOrder,
  getRetrievalProductSearchPlan,
  importRetrieveProductFromVariantBarcode,
  importRetrieveProductFromVariantDefaultCode,
} from './lib/product-retrieval';

export type {
  CurrencyRef,
  IndexedSaleOrderLine,
  LineExtensionAmountNode,
  OrderLineNode,
  PartnerDeliveryAddresses,
  SaleOrderConfigInput,
  SaleOrderConfigVals,
  SaleOrderHeaderInput,
  SaleOrderPaymentTermsNode,
} from './lib/sale-order-export';
export {
  SALE_ORDER_CUSTOMIZATION_ID,
  SALE_ORDER_DOCUMENT_TYPE,
  SALE_ORDER_FIXED_TAXES_AS_ALLOWANCE_CHARGES,
  SALE_ORDER_ORDER_TYPE_CODE,
  SALE_ORDER_PROFILE_ID,
  SALE_ORDER_USE_COMPANY_CURRENCY,
  collapseSaleOrderDeliveryNodes,
  computeLineExtensionAmountTotal,
  computeSaleOrderConfigVals,
  getSaleLineAllowanceChargeDiscountNode,
  getSaleOrderDeliveryNode,
  getSaleOrderHeaderNode,
  getSaleOrderPaymentTermsNode,
  indexSaleOrderLines,
  selectPartnerShipping,
} from './lib/sale-order-export';

export type {
  AdaptedSaleOrderLine,
  CreateCommand,
  ImportedSaleLine,
  ImportedSaleLineRecompute,
  ImportLineVals,
} from './lib/sale-order-import';
export {
  ORDER_ID_XPATH,
  ORDER_LINE_XPATH,
  ORDER_ORIGIN_XPATH,
  SALE_PRODUCT_XPATHS,
  adaptSaleOrderLineVals,
  buildOrderLineCommands,
  getSaleProductXpaths,
  importSaleProduct,
  mergeOrderLinesAndAllowances,
  recomputeImportedSaleLines,
  retrieveSaleLineVals,
  setOrderPartnerId,
  stripOrderNote,
} from './lib/sale-order-import';

export type {
  ActivitySetDetailsPlan,
  CustomerReferenceLine,
  EdiDecoder,
  SaleEdiDecoder,
  SaleImportFileType,
  SaleLineVals,
  SaleLineValsTuple,
  SetTaxCommand,
} from './lib/sale-order';
export {
  ACTIVITY_TODO_XML_ID,
  SALE_EDI_BUILDER,
  SALE_EDI_DECODER_PRIORITY,
  buildActivitySetDetailsMessage,
  classifySaleImportFileType,
  getActivitySetDetailsPlan,
  getSaleEdiBuilders,
  getSaleEdiDecoder,
  getSaleLineValsList,
  shouldStoreCustomerProductReference,
} from './lib/sale-order';

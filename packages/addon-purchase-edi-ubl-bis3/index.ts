// Public entry point: pure ports of Odoo 20 purchase_edi_ubl_bis3 behavior
// (BIS Ordering 3.5 identifiers, import file-type/decoder decisions, order
// header/config helpers, line/import mapping helpers, and the invoice line
// group/ungroup guard). Implementation lives in lib/ and is private
// (packages/README.md). The XML builder, ORM import/export pipeline, views and
// translations are not ported; docs/diff/purchase-edi-ubl-bis3.md maps every
// method to ported, gap or out of scope.

export type {
  DeliveryAddressRef,
  PurchaseOrderHeaderInput,
  PurchaseOrderLineTuple,
  PurchaseOrderLineVal,
  PurchaseOrderProductRef,
  SupplierInfoRef,
} from './lib/purchase-edi-ubl-bis3';

export {
  PURCHASE_BIS3_CUSTOMIZATION_ID,
  PURCHASE_BIS3_DOCUMENT_TYPE,
  PURCHASE_BIS3_FIXED_TAXES_AS_ALLOWANCE_CHARGES,
  PURCHASE_BIS3_IMPORT_FILE_TYPE,
  PURCHASE_BIS3_IMPORT_PRIORITY,
  PURCHASE_BIS3_ORDER_TYPE_CODE,
  PURCHASE_BIS3_PROFILE_ID,
  PURCHASE_BIS3_USE_COMPANY_CURRENCY,
  PURCHASE_ORDER_IMPORT_ACTIVITY_PREFIX,
  formatPurchaseOrderImportActivity,
  getPurchaseOrderBuyerItemId,
  getPurchaseOrderDeliveryNodeClearings,
  getPurchaseOrderDeliveryPartnerId,
  getPurchaseOrderDiscountNodeClearings,
  getPurchaseOrderHeaderValues,
  getPurchaseOrderImportDecoder,
  getPurchaseOrderImportFileType,
  getPurchaseOrderLineItemName,
  getPurchaseOrderLineValsList,
  getPurchaseOrderSellerItemId,
  isPurchaseBis3CustomizationId,
  normalizePurchaseOrderImportLine,
  shouldBlockInvoiceLineGroupUngroup,
} from './lib/purchase-edi-ubl-bis3';

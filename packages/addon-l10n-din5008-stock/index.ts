// Public entry point: pure ports of Odoo 20 l10n_din5008_stock report behavior
// (the stock.picking model guard, picking-type report names, the
// delivery-address decisions, the address block cells and the document
// title). Implementation lives in lib/ and is private (packages/README.md).
// ORM loading, views, QWeb reports and translations are not ported.

export type { StockPickingRecord } from './lib/picking-record';
export { STOCK_PICKING_MODEL, isStockPicking } from './lib/picking-record';

export { isToExternalLocation, pickingTypeReportName } from './lib/picking-type';

export type { TaxIdentifierLine } from './lib/tax-identifier';
export { DEFAULT_VAT_LABEL, taxIdentifierLine } from './lib/tax-identifier';

export type {
  DeliveryAddressInput,
  DeliverySlipAddressPlan,
  StockPickingPartners,
} from './lib/delivery-address';
export {
  DELIVERY_ADDRESS_CONTACT_FIELDS,
  deliverySlipAddressPlan,
  mainAddressPartnerId,
  shouldPrintDeliveryAddress,
} from './lib/delivery-address';

export type {
  StockAddressBlockInput,
  StockAddressBlockPlan,
  StockAddressCell,
  StockAddressCellKind,
} from './lib/address-block';
export {
  STOCK_ADDRESS_CELL_LABELS,
  STOCK_ADDRESS_CONTACT_FIELDS,
  stockAddressBlockPlan,
} from './lib/address-block';

export type { StockDocumentTitle, StockTitleInput } from './lib/document-title';
export { stockDocumentTitle } from './lib/document-title';

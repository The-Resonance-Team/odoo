// Public entry point: pure ports of Odoo 20 l10n_din5008_purchase report
// behavior (the purchase-order model guard, information block, shipping
// address block and document title). Implementation lives in lib/ and is
// private (packages/README.md). ORM loading, views, QWeb reports and
// translations are not ported.

export type { PurchaseRecord } from './lib/purchase-record';
export { PURCHASE_ORDER_MODEL, isPurchaseOrder } from './lib/purchase-record';

export type { CalendarDate, DateParts } from './lib/calendar-date';
export { formatDdMmYyyy, parseCalendarDate } from './lib/calendar-date';

export type { PurchaseInformationInput, PurchaseInformationRow } from './lib/document-information';
export { purchaseInformationRows, purchaseNameLabel } from './lib/document-information';

export type { PurchaseTitleInput } from './lib/document-title';
export {
  CANCELLED_PURCHASE_ORDER_TITLE,
  PURCHASE_ORDER_TITLE,
  PURCHASE_QUOTATION_TITLE,
  purchaseDocumentTitle,
} from './lib/document-title';

export type {
  PurchaseAddressBlockInput,
  PurchaseAddressBlockPlan,
  PurchaseShippingAddressSource,
} from './lib/address-block';
export { SHIPPING_ADDRESS_CONTACT_FIELDS, purchaseAddressBlockPlan } from './lib/address-block';

// Public entry point: pure ports of Odoo 20 l10n_din5008_sale report behavior
// (the sale.order model guard, information block rows, the secondary address
// block, the main-address VAT line, the document title, the position column
// and the unit-price options). Implementation lives in lib/ and is private
// (packages/README.md). ORM loading, views, QWeb reports and translations are
// not ported.

export type { SaleRecord } from './lib/sale-record';
export {
  isQuotationState,
  isSaleOrder,
  SALE_ORDER_MODEL,
  SALE_QUOTATION_STATES,
} from './lib/sale-record';

export type { CalendarDate, DateParts } from './lib/calendar-date';
export { formatDdMmYyyy, parseCalendarDate } from './lib/calendar-date';

export type { SaleAddressPartner } from './lib/partner';
export { samePartner } from './lib/partner';

export type { TaxIdentifierLine } from './lib/tax-identifier';
export { DEFAULT_VAT_LABEL, taxIdentifierLine } from './lib/tax-identifier';

export type { SaleTitleInput } from './lib/document-title';
export {
  SALE_ORDER_TITLE,
  SALE_PROFORMA_TITLE,
  SALE_QUOTATION_TITLE,
  saleDocumentTitle,
} from './lib/document-title';

export type { SaleInformationInput, SaleInformationRow } from './lib/document-information';
export { saleInformationRows } from './lib/document-information';

export type {
  SaleAddressBlockInput,
  SaleAddressBlockPlan,
  SaleAddressCell,
  SaleAddressCellKind,
} from './lib/address-block';
export {
  SALE_ADDRESS_CELL_LABELS,
  SALE_ADDRESS_CONTACT_FIELDS,
  saleAddressBlockPlan,
} from './lib/address-block';

export type { MainAddressInput, MainAddressPlan } from './lib/main-address';
export { mainAddressPlan } from './lib/main-address';

export type { PositionColumnPlan } from './lib/position-column';
export {
  POSITION_COLUMN_LABEL,
  positionColumnPlan,
  positionLineNumbers,
} from './lib/position-column';

export type {
  CurrencyRef,
  MonetaryOptions,
  UnitPriceInput,
  UnitPricePlan,
  UnitPriceSpan,
} from './lib/unit-price';
export { unitPriceMonetaryOptions, unitPricePlan } from './lib/unit-price';

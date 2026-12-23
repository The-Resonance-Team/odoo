// Public entry point: pure ports of Odoo 20 l10n_in_purchase_stock, the
// purchase/stock bridge of the Indian GST localization (warehouse address on
// bills, move price unit and taxes from purchase lines, picking dropship
// destination and fiscal position). Implementation lives in lib/ and is
// private (packages/README.md). Views, data, i18n and ORM/DML are not ported;
// docs/diff/l10n-in-purchase-stock.md maps every method.

export type { L10nInTaxRef } from './lib/taxes';
export { flattenTaxesHierarchy, hasPriceIncludedTax } from './lib/taxes';

export type { PurchaseInvoiceLine } from './lib/account-move';
export { l10nInWarehouseAddress } from './lib/account-move';

export type { ProductPriceUnitInput, ProductTaxDetails, PurchaseLinePrice } from './lib/stock-move';
export { computeL10nInPriceUnit, l10nInProductTaxes } from './lib/stock-move';

export { l10nInDropshipDest, l10nInFiscalPosition } from './lib/stock-picking';

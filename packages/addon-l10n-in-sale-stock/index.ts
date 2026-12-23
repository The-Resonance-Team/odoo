// Public entry point: pure ports of Odoo 20 l10n_in_sale_stock, the sale/stock
// bridge of the Indian GST localization (warehouse address on invoices, move
// price unit and taxes from sale lines, picking invoice partner and fiscal
// position). Implementation lives in lib/ and is private (packages/README.md).
// Views, data, i18n and ORM/DML are not ported; docs/diff/l10n-in-sale-stock.md
// maps every method.

export type { L10nInTaxRef } from './lib/taxes';
export { flattenTaxesHierarchy, hasPriceIncludedTax } from './lib/taxes';

export type { SaleInvoiceLine } from './lib/account-move';
export { l10nInWarehouseAddress } from './lib/account-move';

export type { ProductPriceUnitInput, ProductTaxDetails, SaleLinePrice } from './lib/stock-move';
export { computeL10nInPriceUnit, l10nInProductTaxes } from './lib/stock-move';

export { l10nInFiscalPosition, l10nInInvoicePartner } from './lib/stock-picking';

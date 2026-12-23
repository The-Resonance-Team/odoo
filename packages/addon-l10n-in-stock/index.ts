// Public entry point: pure ports of Odoo 20 l10n_in_stock, the stock bridge of
// the Indian GST localization (price unit from the product standard price,
// supplier/customer tax selection, commercial-invoice decision and the picking
// hooks). Implementation lives in lib/ and is private (packages/README.md).
// Views, data, i18n and ORM/DML are not ported; docs/diff/l10n-in-stock.md maps
// every method.

export type { ProductPriceUnitInput, ProductTaxDetails, ProductTaxSource } from './lib/stock-move';
export { computeL10nInPriceUnit, l10nInProductTaxDetails } from './lib/stock-move';

export {
  l10nInDropshipDestPartner,
  l10nInFiscalPosition,
  l10nInInvoicePartner,
  shouldGenerateCommercialInvoice,
} from './lib/stock-picking';

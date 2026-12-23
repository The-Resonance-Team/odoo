/**
 * Public Brazil website-sale entry point: the order-total display decisions
 * of Odoo 20's `l10n_br_website_sale`. Implementation is private under lib/
 * (packages/README.md).
 */
export {
  BRAZIL_COUNTRY_CODE,
  HIDDEN_CLASS,
  ORDER_TOTAL_BORDER_CLASS,
  websiteSaleTotalRowDecisions,
} from './lib/totals-display';
export type {
  CountryCode,
  WebsiteSaleTotalRow,
  WebsiteSaleTotalRowDecision,
  WebsiteSaleTotalTemplate,
} from './lib/totals-display';

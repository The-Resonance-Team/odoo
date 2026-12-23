// Public entry point: pure ports of Odoo 20 l10n_br_sales behavior, the
// Brazil-specific sale portal and tax totals view names. Implementation lives
// in lib/ and is private (packages/README.md). Views, reports, translations
// and data loading are not ported; docs/diff/l10n-br-sales.md maps every method.

export type { CompanyCountryCode } from './lib/templates';
export {
  BRAZIL_COUNTRY_CODE,
  isBrazilCompany,
  portalContentViewName,
  taxTotalsViewName,
} from './lib/templates';

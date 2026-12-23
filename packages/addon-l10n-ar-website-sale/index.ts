// Public entry point: pure ports of Odoo 20 l10n_ar_website_sale.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// wiring, views, templates, assets and HTTP controllers are not ported;
// docs/diff/l10n-ar-website-sale.md maps every method to ported, gap or out of
// scope.

export type {
  AdaptPriceUnitInput,
  ApplyTaxesToPriceInput,
  IsPriceIncludedOptions,
  TaxDisplay,
  TaxLike,
  WebsiteTaxDisplay,
} from './lib/taxes';
export {
  adaptPriceUnitToAnotherTaxes,
  applyTaxesToPrice,
  isPriceIncluded,
  resolveTaxDisplay,
} from './lib/taxes';

export type {
  ArPriceDisplayContext,
  CombinationPriceInfo,
  TaxPriceInput,
  TemplatePriceInfo,
} from './lib/display';
export {
  combinationInfoTaxExcluded,
  computeShowBothPrices,
  showBothPricesSetting,
  showsBothPrices,
  showsTaxExcludedPrice,
  templatePriceTaxExcluded,
} from './lib/display';

export type { ArcaResponsibilityVisibility } from './lib/checkout';
export { arcaResponsibilityClass, showArcaResponsibility } from './lib/checkout';

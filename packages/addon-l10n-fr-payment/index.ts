// Public entry point: pure ports of Odoo 20 l10n_fr_payment (Worldline/CAWL
// payment-provider branding for French companies) and of the l10n_fr country
// helper it reads. Implementation lives in lib/ and is private
// (packages/README.md). docs/diff/l10n-fr-payment.md maps every method to
// ported, gap or out of scope.

export { FRANCE_COUNTRY_CODES, isFranceCountry } from './lib/france';
export type { CompanyRef } from './lib/france';

export {
  applyWorldlineBranding,
  brandingForCreatedProviders,
  defaultWorldlineBranding,
  DEFAULT_WORLDLINE_ICON_PATH,
  DEFAULT_WORLDLINE_NAME,
  frWorldlineBranding,
  FR_WORLDLINE_ICON_PATH,
  FR_WORLDLINE_NAME,
  isWorldlineProvider,
  loadImageBinary,
  WORLDLINE_PROVIDER_CODE,
  WORLDLINE_PROVIDER_XMLID,
} from './lib/branding';
export type {
  BrandingWrite,
  ImageFileReader,
  PaymentProviderRef,
  WorldlineBrandingValues,
} from './lib/branding';

export {
  changedFranceCompanies,
  companyWriteBranding,
  selectRebrandProviders,
  worldlineCompanyProviderDomain,
} from './lib/company-write';
export type { WorldlineCompanyDomain } from './lib/company-write';

export { postInitBranding, selectWorldlineProviders, uninstallBranding } from './lib/hooks';

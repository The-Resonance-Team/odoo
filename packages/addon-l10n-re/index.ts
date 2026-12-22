/**
 * Public Réunion localization entry point.
 *
 * Odoo 20's `l10n_re` addon has no models or data of its own; it aliases the
 * French company chart template. The pure decisions are exported here and the
 * implementation stays private under lib/ (packages/README.md).
 */
export { L10N_RE_MANIFEST } from './lib/manifest';
export type { L10nReManifest } from './lib/manifest';
export {
  CHART_TEMPLATE_COUNTRY_FALLBACK,
  RE_CODE_DIGITS,
  RE_PARENT_TEMPLATE_CODE,
  RE_TEMPLATE_CODE,
  chartTemplateCountryFallback,
  chartTemplateSelectionCountry,
  derefAccountTagsTemplateCode,
  parentTemplateChain,
  reTemplateData,
} from './lib/chart-template';
export type { ReTemplateData } from './lib/chart-template';
export { FRANCE_COUNTRY_CODES, isAccountingUnalterable, isFranceCountryCode } from './lib/country';
export type { FranceCountryCode } from './lib/country';
export {
  VAT_SIREN_RE,
  extendIdentifierFields,
  preferredRoutingIdentifier,
  sirenFromVat,
} from './lib/fiscal-identifiers';
export type { RoutingIdentifier } from './lib/fiscal-identifiers';
export { shouldClearSameVatPartner } from './lib/partner';

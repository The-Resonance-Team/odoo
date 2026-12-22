/**
 * Public Mayotte localization entry point.
 *
 * Odoo 20's l10n_yt has no Python models and no data files of its own: it is a
 * manifest, an empty __init__.py and i18n. This package therefore exposes only
 * the manifest contract and the country/chart facts it declares. The chart,
 * accounts, taxes and tax report belong to the l10n_fr_account dependency and
 * are not ported here. Implementation stays private under lib/
 * (packages/README.md).
 */
export { L10N_YT_MANIFEST } from './lib/manifest';
export type { L10nYtManifest } from './lib/manifest';
export { L10N_YT_COUNTRY_CODE, l10nYtAppliesToCountry } from './lib/country';
export { L10N_YT_CHART_MODULE, L10N_YT_OWNS_CHART_DATA } from './lib/chart';

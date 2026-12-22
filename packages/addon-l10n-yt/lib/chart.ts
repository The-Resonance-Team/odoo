/**
 * The module that provides l10n_yt's accounting chart.
 *
 * l10n_yt ships no chart template, account, tax, tax group or report data: its
 * only files are __manifest__.py, an empty __init__.py and i18n
 * (odoo-old/addons/l10n_yt). Its manifest depends on l10n_fr_account
 * (__manifest__.py:10-13), which owns the French chart and the
 * "Domestic - Mayotte" fiscal position
 * (l10n_fr_account/data/template/account.fiscal.position-fr.csv:8).
 */
export const L10N_YT_CHART_MODULE = 'l10n_fr_account';

/**
 * Whether l10n_yt itself carries chart data.
 *
 * False at the pin: the addon has no models/ or data/ directory, so the chart,
 * accounts, taxes and tax report all come from L10N_YT_CHART_MODULE.
 */
export const L10N_YT_OWNS_CHART_DATA = false;

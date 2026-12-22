/**
 * res.config.settings extension of l10n_us_account
 * (models/res_config_settings.py:4-7, views/res_config_settings_views.xml):
 * the U.S. Direct Deposit (via Wise) upgrade boolean. Installing the module is
 * a deployment action; only its default and US visibility are pure.
 */

/** The module the setting installs. */
export const US_DIRECT_DEPOSIT_MODULE = 'l10n_us_direct_deposit';

/** Boolean fields default to false. */
export const US_DIRECT_DEPOSIT_DEFAULT = false;

/** The setting is invisible when the company country is not the US. */
export function usDirectDepositSettingVisible(countryCode: string | null | undefined): boolean {
  return countryCode === 'US';
}

import { TW_SETTINGS } from './bundle';

/**
 * Company/partner defaults the l10n_tw data files declare.
 *
 * res_country_data.xml sets `enforce_cities` on base.tw, so a TW partner's city
 * is a res.city choice. res_currency_data.xml activates base.TWD and puts its
 * symbol before the amount. Both are data defaults, not behavior.
 */

export interface TwCountryDefaults {
  readonly enforceCities: boolean;
}

export interface TwCurrencyDefaults {
  readonly code: string;
  readonly active: boolean;
  readonly position: string;
}

export const TW_COUNTRY_DEFAULTS: TwCountryDefaults = TW_SETTINGS.country;
export const TW_CURRENCY_DEFAULTS: TwCurrencyDefaults = TW_SETTINGS.currency;

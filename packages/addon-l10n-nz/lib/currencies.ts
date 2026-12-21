/**
 * Currencies l10n_nz activates, from data/res_currency_data.xml:4-24. The
 * records are existing base currencies written with active True inside a
 * noupdate block; only the set is data, the write is ORM loading (out of
 * scope). NZD is the New Zealand currency; AUD, JPY, INR and GBP are the
 * common trading-partner currencies the addon enables.
 */
export const NZ_ACTIVATED_CURRENCIES = ['NZD', 'AUD', 'JPY', 'INR', 'GBP'] as const;

export type NzActivatedCurrency = (typeof NZ_ACTIVATED_CURRENCIES)[number];

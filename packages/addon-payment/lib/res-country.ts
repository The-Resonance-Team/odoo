// `res.country` payment behavior.
// Source: Odoo 20 addons/payment/models/res_country.py.

/**
 * `_compute_provider_support` (res_country.py:20-29): Stripe maps the
 * country code through its own mapping (falling back to the code) and checks
 * membership in its supported countries; Mercado Pago checks the code
 * directly. Both flags are false when the provider module is not installed.
 * The provider constants live in their modules and are passed in.
 */
export function computeProviderSupport(
  countryCode: string,
  options: {
    readonly stripeInstalled: boolean;
    readonly stripeCountryMapping: Readonly<Record<string, string>>;
    readonly stripeSupportedCountries: readonly string[];
    readonly mercadoPagoInstalled: boolean;
    readonly mercadoPagoSupportedCountries: readonly string[];
  },
): { readonly isStripeSupportedCountry: boolean; readonly isMercadoPagoSupportedCountry: boolean } {
  return {
    isStripeSupportedCountry:
      options.stripeInstalled &&
      options.stripeSupportedCountries.includes(
        Object.hasOwn(options.stripeCountryMapping, countryCode)
          ? (options.stripeCountryMapping[countryCode] as string)
          : countryCode,
      ),
    isMercadoPagoSupportedCountry:
      options.mercadoPagoInstalled && options.mercadoPagoSupportedCountries.includes(countryCode),
  };
}

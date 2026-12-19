// `res.company` payment behavior.
// Source: Odoo 20 addons/payment/models/res_company.py.

export type OnboardingPaymentModule = 'mercado_pago' | 'razorpay' | 'stripe';

/**
 * `_compute_onboarding_payment_module` (res_company.py:32-41): Razorpay for
 * INR companies, Stripe for countries it supports, Mercado Pago for the
 * countries it supports, otherwise nothing. Country support flags come from
 * the provider modules (see `res-country.ts`); a company without a currency
 * or country reads an empty recordset, i.e. a falsy name and false flags.
 */
export function computeOnboardingPaymentModule(options: {
  readonly currencyName: string | null;
  readonly isStripeSupportedCountry: boolean;
  readonly isMercadoPagoSupportedCountry: boolean;
}): OnboardingPaymentModule | null {
  if (options.currencyName === 'INR') return 'razorpay';
  if (options.isStripeSupportedCountry) return 'stripe';
  if (options.isMercadoPagoSupportedCountry) return 'mercado_pago';
  return null;
}

// Token availability and validation currency decisions.
// Source: Odoo 20 addons/payment/models/payment_provider.py:883-940
// (`_find_available_tokens`, `_get_validation_amount`,
// `_get_validation_currency`).
//
// The base token search is a database query; the port keeps its predicate and
// the currency choice.

/** `_find_available_tokens` base (payment_provider.py:883-893): a caller search. */
export interface AvailableTokenRecord {
  readonly id: number;
  readonly providerId: number;
  readonly partnerId: number;
}

/**
 * The base token search is a database query; the pure predicate is the
 * provider membership and the exact partner match.
 */
export function isTokenAvailable(
  token: AvailableTokenRecord,
  providerIds: readonly number[],
  partnerId: number,
): boolean {
  return providerIds.includes(token.providerId) && token.partnerId === partnerId;
}

/** `_get_validation_amount` base (payment_provider.py:895-907). */
export function getValidationAmount(): number {
  return 0.0;
}

/**
 * Choose the currency of a validation operation.
 *
 * Odoo `_get_validation_currency` (payment_provider.py:909-940): the first
 * currency supported by both the provider and the payment method, or by the
 * only side that restricts currencies; when no side restricts, or there is no
 * intersection, the company currency is used. Empty lists mean "all
 * currencies supported" and are falsy in Odoo, hence the length checks. The
 * payment method's list is empty when no method is in the context.
 */
export function getValidationCurrency(
  providerAvailableCurrencyIds: readonly number[],
  paymentMethodSupportedCurrencyIds: readonly number[],
  companyCurrencyId: number,
): number {
  const providerCurrencies = providerAvailableCurrencyIds;
  const methodCurrencies = paymentMethodSupportedCurrencyIds;
  let validationCurrency: number | undefined;
  if (providerCurrencies.length && methodCurrencies.length) {
    validationCurrency = providerCurrencies.find((id) => methodCurrencies.includes(id));
  } else if (providerCurrencies.length && !methodCurrencies.length) {
    validationCurrency = providerCurrencies[0];
  } else if (!providerCurrencies.length && methodCurrencies.length) {
    validationCurrency = methodCurrencies[0];
  }
  return validationCurrency ?? companyCurrencyId;
}

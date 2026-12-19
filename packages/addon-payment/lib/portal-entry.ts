// `portal.entry` payment visibility.
// Source: Odoo 20 addons/payment/models/portal_entry.py.

/**
 * Whether the payment methods portal card stays visible
 * (portal_entry.py:9-39): it is hidden only when no payment method allows
 * tokenization and the partner has no existing token.
 */
export function shouldShowPaymentMethodsEntry(options: {
  readonly hasMethodsAllowingTokenization: boolean;
  readonly hasExistingTokens: boolean;
}): boolean {
  return options.hasMethodsAllowingTokenization || options.hasExistingTokens;
}

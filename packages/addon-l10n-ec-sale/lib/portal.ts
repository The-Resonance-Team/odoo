import type { SriPaymentId } from './types';

/** The portal payment method fields the Ecuador filter reads. */
export interface PortalPaymentMethod {
  readonly sriPaymentId: SriPaymentId | null;
}

/**
 * `_get_payment_values` extension: for an Ecuadorian company, hide portal
 * payment methods that have no SRI payment method.
 *
 * Ported from `l10n_ec_sale/controllers/portal.py:8-18`. The filter runs only
 * when `company.account_fiscal_country_id.code == 'EC'` (exact equality, not
 * substring) and keeps methods whose `l10n_ec_sri_payment_id` is truthy;
 * otherwise the same list is returned. Odoo's comment gives the reason:
 * posting a move requires a `l10n_ec_sri_payment_id`.
 */
export function filterPortalPaymentMethods<T extends PortalPaymentMethod>(
  paymentMethods: readonly T[],
  fiscalCountryCode: string | null | undefined,
): readonly T[] {
  if (fiscalCountryCode !== 'EC') return paymentMethods;
  return paymentMethods.filter((method) => Boolean(method.sriPaymentId));
}

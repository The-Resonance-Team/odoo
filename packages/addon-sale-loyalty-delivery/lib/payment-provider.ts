// Pure provider filtering from
// odoo-old/addons/sale_loyalty_delivery/models/payment_provider.py:9-27.

export const GIFT_CARD_PROGRAM_TYPE = 'gift_card';
export const EWALLET_PROGRAM_TYPE = 'ewallet';
export const LOYALTY_PAYMENT_PROGRAM_TYPES: readonly string[] = [
  GIFT_CARD_PROGRAM_TYPE,
  EWALLET_PROGRAM_TYPE,
];
export const INCOMPATIBLE_WITH_GIFT_CARDS_AND_EWALLETS =
  'incompatible with gift cards and eWallets';

export interface PayOnDeliveryProvider {
  readonly customMode: string;
  /** The result of p._get_pay_on_delivery_provider_codes() for this provider. */
  readonly payOnDeliveryCodes: readonly string[];
}

export interface FilterAvailableProvidersInput<Provider extends PayOnDeliveryProvider> {
  readonly providers: readonly Provider[];
  /** False/0/null when the call is not tied to a sale order. */
  readonly saleOrderId: bigint | number | string | null;
  /** program_type of the coupon behind each coupon_point_ids record on the order. */
  readonly couponPointProgramTypes: readonly string[];
}

export interface FilterAvailableProvidersResult<Provider> {
  readonly providers: Provider[];
  /** The providers removed for the report (unfiltered - providers). */
  readonly excluded: Provider[];
  /** The add_to_report reason, or null when no loyalty points restrict the order. */
  readonly reason: string | null;
}

/**
 * _find_available_providers: hide pay-on-delivery providers when the order uses
 * a gift card or eWallet, and return the excluded providers plus report reason.
 */
export function filterAvailableProvidersForLoyalty<Provider extends PayOnDeliveryProvider>(
  input: FilterAvailableProvidersInput<Provider>,
): FilterAvailableProvidersResult<Provider> {
  if (
    !input.saleOrderId ||
    !input.couponPointProgramTypes.some((type) => LOYALTY_PAYMENT_PROGRAM_TYPES.includes(type))
  ) {
    return { providers: [...input.providers], excluded: [], reason: null };
  }
  const providers: Provider[] = [];
  const excluded: Provider[] = [];
  for (const provider of input.providers) {
    if (provider.payOnDeliveryCodes.includes(provider.customMode)) {
      excluded.push(provider);
    } else {
      providers.push(provider);
    }
  }
  return {
    providers,
    excluded,
    reason: INCOMPATIBLE_WITH_GIFT_CARDS_AND_EWALLETS,
  };
}

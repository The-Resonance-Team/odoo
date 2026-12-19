// Pure ports of the website_sale_stock extensions of the choose.delivery.carrier
// wizard. Source: odoo-old/addons/website_sale_stock/wizard/choose_delivery_carrier.py
// (pinned 67611077d3ee):21-47. The wizard record, its writes and the translated
// UserError stay in the caller; the pickup primitives live in lib/pickup.ts.

import { isPickupAddressMismatch } from './pickup';

/** The UserError Odoo raises when no pickup point matches the method. */
export const PICKUP_POINT_REQUIRED_ERROR = 'pickup-point-required';

export interface DeliveryWizardConfirmInput {
  readonly isPickupRequired: boolean;
  readonly shippingPickupDeliveryMethodId: bigint | null;
  readonly carrierId: bigint | null;
  readonly partnerShippingId: bigint | null;
}

export type DeliveryWizardConfirmPlan =
  | {
      readonly error: typeof PICKUP_POINT_REQUIRED_ERROR;
      /** The order shipping partner is not touched when the check fails. */
      readonly orderShippingPartnerId: null;
    }
  | {
      readonly error: null;
      /** Only a pickup method copies the wizard partner onto the order. */
      readonly orderShippingPartnerId: bigint | null;
    };

/**
 * button_confirm (choose_delivery_carrier.py:21-32): a pickup method requires
 * a pickup point of the same delivery method before the wizard confirms, then
 * the selected partner becomes the order's shipping partner.
 */
export function planDeliveryWizardConfirm(
  input: DeliveryWizardConfirmInput,
): DeliveryWizardConfirmPlan {
  if (
    isPickupAddressMismatch({
      isPickupRequired: input.isPickupRequired,
      pickupDeliveryMethodId: input.shippingPickupDeliveryMethodId,
      carrierId: input.carrierId,
    })
  ) {
    return { error: PICKUP_POINT_REQUIRED_ERROR, orderShippingPartnerId: null };
  }
  return {
    error: null,
    orderShippingPartnerId: input.isPickupRequired ? input.partnerShippingId : null,
  };
}

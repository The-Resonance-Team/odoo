// Pure port of Odoo 20 pos_online_payment/controllers/payment_status.py.
// The controller, the transaction recordset and the QWeb rendering stay with
// the caller.

export const POS_PAYMENT_STATUS_TEMPLATE = 'pos_online_payment.pos_payment_status';

/** `get_payment_status_template_xmlid` (`payment_status.py:8-11`): null means the base template. */
export function paymentStatusTemplateXmlid(txPosOrderId?: number | null): string | null {
  return txPosOrderId ? POS_PAYMENT_STATUS_TEMPLATE : null;
}

export interface PosPaymentStatusValuesInput {
  trackingNumber: string | null;
  isRestaurant: boolean;
  /** `config.logo and image_data_uri(config.logo)`: the data URI is the caller's. */
  posLogo: string | false;
  companyName: string;
}

/**
 * `_update_payment_status_values` (`payment_status.py:22-28`): the POS keys
 * added to the payment status values. `image_data_uri` (image encoding and
 * mimetype detection) is not ported; the caller supplies the rendered logo.
 */
export function updatePaymentStatusValues(
  values: Readonly<Record<string, unknown>>,
  input: PosPaymentStatusValuesInput,
): Record<string, unknown> {
  return {
    ...values,
    pos_tracking_number: input.trackingNumber,
    pos_is_restaurant: input.isRestaurant,
    pos_logo: input.posLogo,
    pos_company_name: input.companyName,
  };
}

// Odoo 20 source: odoo-old/addons/pos_mollie/controllers/webhook.py

export type MollieWebhookPayload = {
  paymentUuid: string;
  paymentMethodId: number;
  posSessionId: number;
};

export type MolliePaymentDetails = {
  cardFunding?: string;
  cardNumber?: string;
  cardLabel?: string;
};

export type MolliePaymentInfo = {
  status: string;
  details?: MolliePaymentDetails | null;
  statusReason?: unknown;
};

export type MollieWebhookNotification = {
  session_id: number;
  payment_id: string;
  payment_uuid: string;
  status: string;
  card_type?: string;
  card_no?: string;
  card_brand?: string;
  status_reason?: unknown;
};

/**
 * Whether the webhook can be processed. Odoo ignores (returns "OK") when the
 * signed payload is invalid or the referenced payment method/session is missing.
 */
export function canProcessMollieWebhook(input: {
  payloadValid: boolean;
  paymentMethodExists: boolean;
  posSessionExists: boolean;
}): boolean {
  return input.payloadValid && input.paymentMethodExists && input.posSessionExists;
}

/**
 * Build the POS bus notification sent by the Mollie webhook controller.
 *
 * Matches Odoo: copies card fields only for paid payments; copies statusReason
 * only for expired/failed/canceled. The session id is carried as a number.
 */
export function buildMollieWebhookNotification(input: {
  paymentId: string;
  payload: MollieWebhookPayload;
  paymentInfo: MolliePaymentInfo;
}): MollieWebhookNotification {
  const message: MollieWebhookNotification = {
    session_id: Number(input.payload.posSessionId),
    payment_id: input.paymentId,
    payment_uuid: input.payload.paymentUuid,
    status: input.paymentInfo.status,
  };

  if (message.status === 'paid') {
    const details = input.paymentInfo.details ?? undefined;
    message.card_type = details?.cardFunding;
    message.card_no = details?.cardNumber;
    message.card_brand = details?.cardLabel;
  } else if (
    message.status === 'expired' ||
    message.status === 'failed' ||
    message.status === 'canceled'
  ) {
    message.status_reason = input.paymentInfo.statusReason;
  }

  return message;
}

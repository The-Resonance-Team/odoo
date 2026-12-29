// Odoo 20 source: addons/pos_bancontact_pay/controllers/webhook.py.

import { LOG_PREFIX, WEBHOOK_FINAL_STATUSES, type BancontactWebhookStatus } from './const';

export type BancontactWebhookPayload = {
  paymentId?: unknown;
  status?: unknown;
  amount?: unknown;
  transferAmount?: unknown;
  currency?: unknown;
};

export type PaymentMethodRef = {
  id: number;
  paymentProvider: string;
  bancontactPpid?: string | null;
  bancontactTestMode?: boolean;
};

export type PosConfigRef = {
  id: number;
  paymentMethodIds: number[];
};

export type PaymentRef = {
  paymentStatus?: string | null;
  posOrderState?: string | null;
};

export function parsePositiveInt(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) return value;
  if (typeof value === 'string' && /^[0-9]+$/.test(value)) {
    const n = Number(value);
    if (Number.isInteger(n) && n > 0) return n;
  }
  return null;
}

export function isSupportedBancontactPaymentMethod(
  method: PaymentMethodRef | null | undefined,
): method is PaymentMethodRef {
  return !!method && method.paymentProvider === 'bancontact_pay';
}

export function isPaymentMethodConfiguredOnPos(
  methodId: number,
  config: PosConfigRef | null | undefined,
): boolean {
  return !!config && config.paymentMethodIds.includes(methodId);
}

export function isBancontactWebhookStatus(value: unknown): value is BancontactWebhookStatus {
  return typeof value === 'string' && (WEBHOOK_FINAL_STATUSES as readonly string[]).includes(value);
}

export function isBancontactPaymentFinalized(payment: PaymentRef | null | undefined): boolean {
  if (!payment) return false;
  return payment.paymentStatus === 'done' || payment.posOrderState !== 'draft';
}

export function getWebhookNotification(
  bancontactId: string,
  bancontactStatus: BancontactWebhookStatus,
): {
  notification: 'BANCONTACT_PAY_PAYMENTS_NOTIFICATION';
  payload: { bancontact_id: string; bancontact_status: BancontactWebhookStatus };
} {
  return {
    notification: 'BANCONTACT_PAY_PAYMENTS_NOTIFICATION',
    payload: { bancontact_id: bancontactId, bancontact_status: bancontactStatus },
  };
}

export type WebhookDecision =
  | { kind: 'reject'; status: 400 | 403; body: string; log: string }
  | { kind: 'ignore'; status: 204; log: string }
  | {
      kind: 'notify';
      status: 200;
      notification: 'BANCONTACT_PAY_PAYMENTS_NOTIFICATION';
      payload: { bancontact_id: string; bancontact_status: BancontactWebhookStatus };
      log: string;
    };

/**
 * Pure webhook decision mirroring BancontactPayController.bancontact_pay_webhook.
 * Signature verification and DB lookups are done by the caller; this function
 * decides the response given those results.
 */
export function decideBancontactWebhook(input: {
  configId: unknown;
  paymentMethodId: unknown;
  paymentMethod: PaymentMethodRef | null;
  config: PosConfigRef | null;
  signatureValid: boolean;
  signatureError?: string | null;
  payload: BancontactWebhookPayload | null | undefined;
  existingPayment: PaymentRef | null;
  logId: string;
}): WebhookDecision {
  const prefix = `${LOG_PREFIX} - ${input.logId}`;

  if (!isSupportedBancontactPaymentMethod(input.paymentMethod)) {
    return {
      kind: 'reject',
      status: 400,
      body: 'Invalid POS configuration',
      log: `${prefix} webhook rejected: invalid payment_method_id=${String(input.paymentMethodId)}`,
    };
  }

  if (!input.signatureValid) {
    return {
      kind: 'reject',
      status: 403,
      body: 'Invalid signature',
      log: `${prefix} webhook rejected: ${input.signatureError ?? 'Invalid signature'}`,
    };
  }

  const pmId = parsePositiveInt(input.paymentMethodId);
  const configId = parsePositiveInt(input.configId);
  if (
    pmId === null ||
    configId === null ||
    !input.config ||
    input.config.id !== configId ||
    !isPaymentMethodConfiguredOnPos(pmId, input.config)
  ) {
    return {
      kind: 'reject',
      status: 400,
      body: 'Invalid POS configuration',
      log: `${prefix} webhook rejected: payment_method_id=${String(input.paymentMethodId)} not configured on config_id=${String(input.configId)}`,
    };
  }

  const bancontactId = typeof input.payload?.paymentId === 'string' ? input.payload.paymentId : '';
  const status = input.payload?.status;
  if (!isBancontactWebhookStatus(status)) {
    return {
      kind: 'ignore',
      status: 204,
      log: `${prefix} webhook ignored: unsupported status=${String(status)} (paymentId=${bancontactId})`,
    };
  }

  if (input.existingPayment && isBancontactPaymentFinalized(input.existingPayment)) {
    return {
      kind: 'ignore',
      status: 204,
      log: `${prefix} webhook ignored: payment already finalized (paymentId=${bancontactId})`,
    };
  }

  const notification = getWebhookNotification(bancontactId, status);
  return {
    kind: 'notify',
    status: 200,
    notification: notification.notification,
    payload: notification.payload,
    log: `${prefix} webhook processed: paymentId=${bancontactId}, status=${status}`,
  };
}

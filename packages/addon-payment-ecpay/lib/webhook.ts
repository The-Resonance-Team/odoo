// ECPay controller / webhook decisions.
// Source: Odoo 20 addons/payment_ecpay/controllers/main.py.

import { verifySignature } from '@odoo/addon-payment';

import { computeEcpayCheckMacValue, type EcpayScalar } from './signature';

/** The redirect target after the return route. */
export const PAYMENT_STATUS_REDIRECT = '/payment/status';

/** The webhook acknowledgement body. */
export const WEBHOOK_ACK = '1|OK';

/**
 * Whether the return route should process payment data.
 * Odoo (main.py:16-50): only POST requests carrying data are processed.
 */
export function shouldProcessReturnNotification(input: {
  readonly method: string;
  readonly hasData: boolean;
}): boolean {
  return input.method.toUpperCase() === 'POST' && input.hasData;
}

/**
 * Whether the webhook route should process payment data.
 * Odoo (main.py:52-89): data must be present and SimulatePaid must be "0".
 * A missing or non-"0" SimulatePaid is treated as a simulation and skipped.
 */
export function shouldProcessWebhookNotification(
  paymentData: Readonly<Record<string, unknown>>,
): boolean {
  const hasData = Object.keys(paymentData).length > 0;
  return hasData && paymentData['SimulatePaid'] === '0';
}

/**
 * Verify an ECPay notification signature.
 *
 * Odoo (main.py:47-50, 82-85): pop CheckMacValue from the payload, compute the expected
 * signature over the remaining data, then verify with constant-time comparison. The port
 * does not mutate the input; it reads CheckMacValue and signs the rest.
 */
export function verifyEcpayNotificationSignature(input: {
  readonly paymentData: Readonly<Record<string, EcpayScalar | undefined>>;
  readonly hashKey: string;
  readonly hashIv: string;
}): boolean {
  const { CheckMacValue: received, ...rest } = input.paymentData;
  const receivedSignature =
    typeof received === 'string' ? received : received == null ? null : String(received);

  const data: Record<string, EcpayScalar> = {};
  for (const [key, value] of Object.entries(rest)) {
    if (value !== undefined) data[key] = value;
  }

  const expectedSignature = computeEcpayCheckMacValue(data, {
    hashKey: input.hashKey,
    hashIv: input.hashIv,
  });
  return verifySignature(receivedSignature, expectedSignature);
}

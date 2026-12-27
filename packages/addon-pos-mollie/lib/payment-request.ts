// Odoo 20 source: odoo-old/addons/pos_mollie/models/pos_payment_method.py
// (mollie_create_payment, mollie_create_refund, _check_mollie_access_right)

import {
  MOLLIE_DEFAULT_LOCALE,
  MOLLIE_PROVIDER_CODE,
  MOLLIE_SELF_ORDER_ACTIONS,
  MOLLIE_SIGNATURE_SCOPE,
  MOLLIE_SUPPORTED_LOCALES,
  MOLLIE_WEBHOOK_EXPIRATION_HOURS,
  MOLLIE_WEBHOOK_ROUTE,
} from './constants';

export type MollieAmount = {
  currency: string;
  value: string;
};

export type MollieCreatePaymentInput = {
  amount: number;
  currencyName: string;
  decimalPlaces: number;
  paymentUuid: string;
  posSessionId: number;
  locale: string | null | undefined;
  supportedLocales?: readonly string[];
  baseUrl: string;
  webhookPayload: string;
  terminalId: string;
};

export type MolliePaymentRequest = {
  amount: MollieAmount;
  locale: string;
  description: string;
  redirectUrl: string;
  webhookUrl: string;
  method: 'pointofsale';
  terminalId: string;
};

export type MollieCreateRefundInput = {
  originalPaymentId: string;
  amount: number;
  currencyName: string;
  decimalPlaces: number;
  paymentUuid: string;
  posSessionId: number;
};

export type MollieRefundRequest = {
  amount: MollieAmount;
  description: string;
};

export type MollieWebhookPayloadToSign = {
  payment_uuid: string;
  payment_method_id: number;
  pos_session_id: number;
};

export function resolveMollieLocale(
  locale: string | null | undefined,
  supportedLocales: readonly string[] = MOLLIE_SUPPORTED_LOCALES,
): string {
  if (locale && supportedLocales.includes(locale)) {
    return locale;
  }
  return MOLLIE_DEFAULT_LOCALE;
}

export function formatMollieAmount(amount: number, decimalPlaces: number): string {
  return amount.toFixed(decimalPlaces);
}

export function buildMollieDescription(input: {
  posSessionId: number;
  paymentUuid: string;
}): string {
  return `pos_session_id=${input.posSessionId},payment_uuid=${input.paymentUuid}`;
}

export function buildMollieWebhookUrl(baseUrl: string, signedPayload: string): string {
  return `${baseUrl}${MOLLIE_WEBHOOK_ROUTE}?payload=${encodeURIComponent(signedPayload)}`;
}

/**
 * Payload signed by Odoo (hash_sign scope "pos_mollie") and embedded in the
 * webhook URL. The controller verifies it before trusting the webhook.
 */
export function buildMollieWebhookPayloadToSign(input: {
  paymentUuid: string;
  paymentMethodId: number;
  posSessionId: number;
}): MollieWebhookPayloadToSign {
  return {
    payment_uuid: input.paymentUuid,
    payment_method_id: input.paymentMethodId,
    pos_session_id: input.posSessionId,
  };
}

export function buildMolliePaymentRequest(input: MollieCreatePaymentInput): MolliePaymentRequest {
  return {
    amount: {
      currency: input.currencyName,
      value: formatMollieAmount(input.amount, input.decimalPlaces),
    },
    locale: resolveMollieLocale(input.locale, input.supportedLocales),
    description: buildMollieDescription({
      posSessionId: input.posSessionId,
      paymentUuid: input.paymentUuid,
    }),
    redirectUrl: `${input.baseUrl}`,
    webhookUrl: buildMollieWebhookUrl(input.baseUrl, input.webhookPayload),
    method: 'pointofsale',
    terminalId: input.terminalId,
  };
}

export function buildMollieRefundRequest(input: MollieCreateRefundInput): MollieRefundRequest {
  return {
    amount: {
      currency: input.currencyName,
      value: formatMollieAmount(input.amount, input.decimalPlaces),
    },
    description: buildMollieDescription({
      posSessionId: input.posSessionId,
      paymentUuid: input.paymentUuid,
    }),
  };
}

/** Odoo requires the Mollie provider API key before creating a payment. */
export function hasMollieApiKey(apiKey: string | null | undefined): boolean {
  return typeof apiKey === 'string' && apiKey.length > 0;
}

/**
 * Odoo access check: allowed for superuser, otherwise requires POS user group.
 * The controller/model raises AccessError when this is false.
 */
export function canAccessMolliePayment(input: {
  isSuperuser: boolean;
  hasPosUserGroup: boolean;
}): boolean {
  return input.isSuperuser || input.hasPosUserGroup;
}

/** The terminal provider selection appends the Mollie provider. */
export function appendMollieTerminalProvider<T extends string>(
  selections: readonly T[],
): (T | typeof MOLLIE_PROVIDER_CODE)[] {
  return [...selections, MOLLIE_PROVIDER_CODE];
}

/** Self-order allowed actions are extended with Mollie actions. */
export function appendMollieSelfOrderActions<T extends string>(
  actions: readonly T[],
): (T | (typeof MOLLIE_SELF_ORDER_ACTIONS)[number])[] {
  return [...actions, ...MOLLIE_SELF_ORDER_ACTIONS];
}

export const MOLLIE_WEBHOOK_SIGNATURE = {
  scope: MOLLIE_SIGNATURE_SCOPE,
  expirationHours: MOLLIE_WEBHOOK_EXPIRATION_HOURS,
} as const;

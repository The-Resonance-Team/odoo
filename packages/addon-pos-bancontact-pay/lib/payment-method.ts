// Odoo 20 source: addons/pos_bancontact_pay/models/pos_payment_method.py.

import {
  API_URLS,
  DEFAULT_BANCONTACT_USAGE,
  PAYMENT_PROVIDER,
  PAYMENT_PROVIDER_LABEL,
  SUPPORTED_CURRENCIES,
  type BancontactApiTarget,
  type BancontactEnvironment,
  type BancontactUsage,
} from "./const";

export type BancontactPaymentMethod = {
  id: number;
  paymentProvider: string;
  bancontactApiKey?: string | null;
  bancontactPpid?: string | null;
  bancontactTestMode?: boolean;
  bancontactUsage: BancontactUsage;
  journalCurrencyName?: string | null;
  companyCurrencyName: string;
  configIds: number[];
};

export type BancontactPaymentCreateInput = {
  uuid?: string;
  amount: number;
  currency?: string;
  configId: number | string;
  shopName?: string;
  description?: string;
};

export function getExternalQrProviderSelection(
  existing: Array<[string, string]> = [],
): Array<[string, string]> {
  return [...existing, [PAYMENT_PROVIDER, PAYMENT_PROVIDER_LABEL]];
}

export function getPosDataFields(existing: string[] = []): string[] {
  return [...existing, "bancontact_usage"];
}

export function isBancontactProvider(provider: string | null | undefined): boolean {
  return provider === PAYMENT_PROVIDER;
}

export function getBancontactCurrencyName(method: {
  journalCurrencyName?: string | null;
  companyCurrencyName: string;
}): string {
  return method.journalCurrencyName || method.companyCurrencyName;
}

export function isSupportedBancontactCurrency(currencyName: string): boolean {
  return (SUPPORTED_CURRENCIES as readonly string[]).includes(currencyName);
}

export function checkBancontactCurrency(method: BancontactPaymentMethod): string | null {
  if (!isBancontactProvider(method.paymentProvider)) return null;
  const currency = getBancontactCurrencyName(method);
  if (isSupportedBancontactCurrency(currency)) return null;
  return (
    `Bancontact Pay only supports these currencies: ${SUPPORTED_CURRENCIES.join(", ")}.
` +
    "The linked journal uses a different currency."
  );
}

export function checkBancontactStickerSinglePosConfig(
  method: Pick<BancontactPaymentMethod, "paymentProvider" | "bancontactUsage" | "configIds">,
): string | null {
  if (
    isBancontactProvider(method.paymentProvider) &&
    method.bancontactUsage === "sticker" &&
    method.configIds.length > 1
  ) {
    return "One Bancontact Pay sticker payment method can only be linked to one POS configuration.";
  }
  return null;
}

export function getBancontactStickerDownloadUrl(paymentMethodId: number): string {
  return `/bancontact_pay/sticker/${paymentMethodId}`;
}

export function getBancontactApiUrl(
  target: BancontactApiTarget,
  testMode: boolean,
): string {
  const env: BancontactEnvironment = testMode ? "preprod" : "production";
  return API_URLS[env][target];
}

export function getCallbackUrl(baseUrl: string, configId: number | string, paymentMethodId: number): string {
  return `${baseUrl}/bancontact_pay/webhook?config_id=${String(configId)}&payment_method_id=${paymentMethodId}`;
}

export function normalizeBancontactReference(uuid: string | undefined): string {
  return (uuid ?? "").replace(/-/g, "").slice(0, 35);
}

export function toBancontactAmountCents(amount: number): number {
  return Math.round((amount ?? 0) * 100);
}

export function buildDisplayPaymentRequest(
  method: Pick<BancontactPaymentMethod, "id" | "bancontactTestMode">,
  data: BancontactPaymentCreateInput,
  baseUrl: string,
): { url: string; payload: Record<string, unknown> } {
  const callbackUrl = getCallbackUrl(baseUrl, data.configId, method.id);
  return {
    url: `${getBancontactApiUrl("merchant", !!method.bancontactTestMode)}/v3/payments`,
    payload: {
      reference: normalizeBancontactReference(data.uuid),
      amount: toBancontactAmountCents(data.amount),
      currency: data.currency ?? "EUR",
      description: (data.description ?? "").slice(0, 140),
      identifyCallbackUrl: callbackUrl,
      callbackUrl,
    },
  };
}

export function buildStickerPaymentRequest(
  method: Pick<BancontactPaymentMethod, "id" | "bancontactTestMode">,
  data: BancontactPaymentCreateInput,
  baseUrl: string,
): { url: string; payload: Record<string, unknown> } {
  const callbackUrl = getCallbackUrl(baseUrl, data.configId, method.id);
  return {
    url: `${getBancontactApiUrl("merchant", !!method.bancontactTestMode)}/v3/payments/pos`,
    payload: {
      reference: normalizeBancontactReference(data.uuid),
      amount: toBancontactAmountCents(data.amount),
      currency: data.currency ?? "EUR",
      description: (data.description ?? "").slice(0, 140),
      identifyCallbackUrl: callbackUrl,
      callbackUrl,
      posId: `pm${method.id}`.slice(0, 36),
      shopId: `pos${String(data.configId ?? "")}`.slice(0, 36),
      shopName: (data.shopName ?? "").slice(0, 36),
    },
  };
}

export function prepareBancontactPaymentRequest(
  method: Pick<BancontactPaymentMethod, "id" | "bancontactUsage" | "bancontactTestMode">,
  data: BancontactPaymentCreateInput,
  baseUrl: string,
): { url: string; payload: Record<string, unknown> } {
  if (method.bancontactUsage === "sticker") {
    return buildStickerPaymentRequest(method, data, baseUrl);
  }
  return buildDisplayPaymentRequest(method, data, baseUrl);
}

export function canCreateBancontactPayment(method: { paymentProvider: string }): string | null {
  if (!isBancontactProvider(method.paymentProvider)) {
    return "Bancontact payments can only be created for payment methods using Bancontact Pay as provider.";
  }
  return null;
}

export function canCancelBancontactPayment(method: { paymentProvider: string }): string | null {
  if (!isBancontactProvider(method.paymentProvider)) {
    return "Bancontact payments can only be cancelled for payment methods using Bancontact Pay as provider.";
  }
  return null;
}

export function canFetchBancontactSticker(
  method: Pick<BancontactPaymentMethod, "paymentProvider" | "bancontactUsage" | "bancontactPpid">,
): string | null {
  if (!isBancontactProvider(method.paymentProvider)) {
    return "Bancontact sticker URL can only be generated for payment methods using Bancontact Pay as provider.";
  }
  if (method.bancontactUsage !== "sticker") {
    return "Bancontact sticker URL can only be generated for payment methods configured with 'Static Sticker' usage.";
  }
  if (!method.bancontactPpid) {
    return "Bancontact PPID must be set to generate the sticker URL.";
  }
  return null;
}

export function getBancontactStickerImageRequest(
  method: Pick<BancontactPaymentMethod, "id" | "bancontactPpid" | "bancontactTestMode">,
): { url: string; params: { f: "PNG"; s: "XL"; c: string } } {
  return {
    url: getBancontactApiUrl("qrcode", !!method.bancontactTestMode),
    params: {
      f: "PNG",
      s: "XL",
      c: `https://payconiq.com/l/1/${method.bancontactPpid}/pm${method.id}`,
    },
  };
}

export function normalizeBancontactQrCodeUrl(qrCode: string | undefined): string {
  if (!qrCode) return "";
  return qrCode + "&f=SVG";
}

export const BANCONTACT_PAYMENT_EXTRA_FIELDS = ["bancontact_id"] as const;
export const BANCONTACT_POS_DATA_FIELDS = ["bancontact_usage"] as const;
export const BANCONTACT_DEFAULT_USAGE: BancontactUsage = DEFAULT_BANCONTACT_USAGE;

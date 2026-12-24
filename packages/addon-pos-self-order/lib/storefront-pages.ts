// Pure page-navigation and page-state decisions from cart_page.js, landing_page.js,
// product_list_page.js, confirmation_page.js and payment_page.js.

/** Product-list/landing/page navigation decisions. */
export function productListShowBackButton(input: {
  readonly changesCount: number;
  readonly lineCount: number;
}): boolean {
  return input.changesCount === 0 || input.lineCount === 0;
}
export function productListBackTarget(input: {
  readonly hasPresets: boolean;
  readonly payAfter: string;
  readonly lineChangesCount: number;
}): 'location' | 'default' {
  const alreadyOrdered = input.payAfter === 'meal' && input.lineChangesCount > 0;
  return input.hasPresets && !alreadyOrdered ? 'location' : 'default';
}
export function productListCheckoutDisabled(input: {
  readonly lineCount: number;
  readonly unsentLineCount: number;
}): boolean {
  return input.lineCount === 0 || input.unsentLineCount === 0;
}
export function landingHidesProductsLink(input: {
  readonly hasDraftOrder: boolean;
  readonly payAfter: string;
}): boolean {
  return input.hasDraftOrder && input.payAfter === 'each';
}
export function landingStartPlan(input: {
  readonly hasDraftOrder: boolean;
  readonly payAfter: string;
  readonly usePresets: boolean;
  readonly hasCurrentPreset: boolean;
  readonly availablePresetCount: number;
}): {
  readonly navigate: 'none' | 'location' | 'product_list';
  readonly selectSinglePreset: boolean;
} {
  if (landingHidesProductsLink(input)) return { navigate: 'none', selectSinglePreset: false };
  if (input.usePresets && !input.hasCurrentPreset) {
    if (input.availablePresetCount === 1)
      return { navigate: 'product_list', selectSinglePreset: true };
    if (input.availablePresetCount > 1) return { navigate: 'location', selectSinglePreset: false };
  }
  return { navigate: 'product_list', selectSinglePreset: false };
}

/** Confirmation page helpers. */
export function confirmationOrderRedirectDecision(input: {
  readonly orderExists: boolean;
  readonly hasPaymentMethod: boolean;
  readonly mode: string;
  readonly payAfter: string;
  readonly orderState?: string;
}): boolean {
  if (!input.orderExists) return true;
  return Boolean(
    input.hasPaymentMethod &&
    input.mode === 'mobile' &&
    input.payAfter === 'each' &&
    input.orderState !== 'paid',
  );
}
export function shouldPrintOrderChanges(mode: string): boolean {
  return mode !== 'mobile';
}
export function canPrintKioskReceipt(input: {
  readonly isPrinting: boolean;
  readonly hasConfirmedOrder: boolean;
  readonly nbPrint?: number | false | null;
}): boolean {
  return !input.isPrinting && input.hasConfirmedOrder && (!input.nbPrint || input.nbPrint < 1);
}
export function defaultLanguageReloadDecision(input: {
  readonly defaultLanguageCode?: string | null;
  readonly currentLanguageCode?: string | null;
  readonly onReload: boolean;
  readonly mode: string;
}): { readonly redirect: boolean; readonly cookieCode: string | null; readonly onReload: boolean } {
  if (
    input.defaultLanguageCode &&
    input.currentLanguageCode !== input.defaultLanguageCode &&
    !input.onReload &&
    input.mode === 'kiosk'
  ) {
    return { redirect: true, cookieCode: input.defaultLanguageCode, onReload: true };
  }
  return { redirect: false, cookieCode: null, onReload: input.onReload };
}

/** Payment page helpers (payment_page.js). */
export function paymentAutoSelectsFirstMethod(methodCount: number): boolean {
  return methodCount === 1;
}
export function paymentShowQrCode(paymentMethodType: string | null, qrCode: unknown): boolean {
  return paymentMethodType === 'external_qr' && Boolean(qrCode);
}
export function paymentCashMethod<
  T extends { readonly type: string; readonly paymentProvider?: string | false | null },
>(mode: string, methods: readonly T[]): T | false {
  if (mode !== 'kiosk') return false;
  return methods.find((method) => method.type === 'cash' && !method.paymentProvider) ?? false;
}

/** `kioskBackgroundImageUrl` / `showDownloadButton` (self_order_service.js:1209-1211,1283-1289). */
export function kioskBackgroundImageUrl(imageId: number | string | null | undefined): string {
  return imageId ? `url('/web/image/ir.attachment/${imageId}/raw')` : 'none';
}
export function showDownloadButton(mode: string, state: string): boolean {
  return mode === 'mobile' && state === 'paid';
}

// Pure storefront decisions ported from self_order_service.js, the snooze tracker
// patch and the preset/landing/product-list helpers.
// Sources: odoo-old/addons/pos_self_order/static/src/app/services/self_order_service.js:
// 230-239,245-279,332-378,460-467,664-677,753-770,1223-1241,1292-1297;
// static/src/app/models/utils/snooze_tracker.js:5-16; utils.js:40-60 (DOM part omitted).

export interface CategoryFacts {
  readonly id: number;
  readonly sequence: number;
  readonly hourAfter: number;
  readonly hourUntil: number;
  readonly associatedProducts?: readonly ProductAvailabilityFacts[];
}

export interface ProductAvailabilityFacts {
  readonly id: number;
  readonly selfOrderAvailable: boolean;
  readonly posCategIds: readonly { readonly id: number }[];
}

export function timeOfDay(hour: number, minute: number): number {
  return hour + minute / 60;
}

/** Category hour window of `getAvailableCategories` (self_order_service.js:255-268). */
export function isCategoryOpenAt(category: CategoryFacts, nowHour: number): boolean {
  const hourStart = category.hourAfter;
  const hourUntil = category.hourUntil;
  if (hourStart === hourUntil || (hourStart === 0 && hourUntil === 24)) return true;
  if (hourStart < hourUntil) return nowHour >= hourStart && nowHour <= hourUntil;
  return !(nowHour >= hourStart && nowHour <= hourUntil);
}

/** `getAvailableCategories` (self_order_service.js:245-269). */
export function getAvailableCategories(input: {
  readonly categories: readonly CategoryFacts[];
  readonly productsByCategIds: Readonly<Record<string, readonly ProductAvailabilityFacts[]>>;
  readonly nowHour: number;
}): CategoryFacts[] {
  return [...input.categories]
    .filter((category) =>
      (category.associatedProducts ?? input.productsByCategIds[String(category.id)] ?? []).some(
        (product) => product.selfOrderAvailable,
      ),
    )
    .sort((a, b) => a.sequence - b.sequence)
    .filter((category) => isCategoryOpenAt(category, input.nowHour));
}

export function isCategoryAvailable(
  availableCategories: readonly CategoryFacts[],
  categoryId: number,
): CategoryFacts | undefined {
  return availableCategories.find((category) => category.id === categoryId);
}

export function selectCurrentCategory(
  availableCategories: readonly CategoryFacts[],
  currentCategoryId: number | null | undefined,
): CategoryFacts | undefined {
  return (
    availableCategories.find((category) => category.id === currentCategoryId) ??
    availableCategories[0]
  );
}

/** `SelfOrder.isProductAvailable` (self_order_service.js:672-677). */
export function isProductAvailableByCategories(
  product: ProductAvailabilityFacts,
  availableCategories: readonly CategoryFacts[],
): boolean {
  return (
    product.posCategIds.length === 0 ||
    product.posCategIds.some((category) =>
      availableCategories.some((available) => available.id === category.id),
    )
  );
}

/** SnoozeTracker patch (snooze_tracker.js:5-16): self-ordering fallback active snooze. */
export function getActiveSelfOrderingSnooze<T extends { readonly type: string }>(
  activeSnoozes: readonly T[],
  baseResult: T | null | undefined,
  type = 'self-ordering',
): T | null {
  if (baseResult) return baseResult;
  if (type !== 'self-ordering') return null;
  return activeSnoozes.find((snooze) => snooze.type === type) ?? null;
}

/** `get selfService` (self_order_service.js:234-239). */
export function getSelfService(input: {
  readonly usePresets: boolean;
  readonly presetCount: number;
  readonly orderPresetServiceAt?: string | null;
  readonly serviceMode: string;
}): string | undefined {
  return input.usePresets && input.presetCount > 0
    ? (input.orderPresetServiceAt ?? undefined)
    : input.serviceMode;
}

/** `get isSessionOpened` (self_order_service.js:241-243). */
export function isSessionOpened(sessionState: string | null | undefined): boolean {
  return sessionState === 'opened';
}

/** `get paymentMethods` / `hasPaymentMethod` (self_order_service.js:460-467). */
export function filterSelfOrderingPaymentMethods<
  T extends { readonly type: string; readonly paymentProvider?: string | false | null },
>(methods: readonly T[]): T[] {
  return methods.filter((method) => method.type !== 'cash' || Boolean(method.paymentProvider));
}
export function hasSelfOrderingPaymentMethod(input: {
  readonly mode: string;
  readonly methods: readonly {
    readonly type: string;
    readonly paymentProvider?: string | false | null;
  }[];
}): boolean {
  return input.mode === 'kiosk' && filterSelfOrderingPaymentMethods(input.methods).length > 0;
}

/** `isValidSelection` (self_order_service.js:753-770). */
export function isValidSelfOrderSelection(input: {
  readonly preset: {
    readonly needsSlot?: boolean;
    readonly needsName?: boolean;
    readonly needsEmail?: boolean;
    readonly needsPartner?: boolean;
    readonly needsPhone?: boolean;
  };
  readonly slot?: string | null;
  readonly partner?: {
    readonly id?: number;
    readonly name?: string | false | null;
    readonly email?: string | false | null;
    readonly phone?: string | false | null;
    readonly street?: string | false | null;
    readonly city?: string | false | null;
    readonly countryId?: number | false | null;
    readonly zip?: string | false | null;
  };
  readonly hasGooglePlacesApiKey?: boolean;
  readonly isValidEmail?: (value: string) => boolean;
  readonly isValidPhone?: (value: string) => boolean;
  readonly isValidSlot?: (slot: string | null | undefined) => boolean;
}): boolean {
  const { id, name, email, phone, street, city, countryId, zip } = input.partner || {};
  const partnerInfo = input.hasGooglePlacesApiKey
    ? Boolean(name && phone && street && city && countryId && zip)
    : Boolean(name && phone && street);
  const selectedPartner = typeof id === 'number' && !Number.isNaN(id);
  const validPartnerInfos = partnerInfo || selectedPartner;
  const emailValid =
    input.isValidEmail?.(String(email ?? '')) ??
    /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(email ?? ''));
  const phoneValid =
    input.isValidPhone?.(String(phone ?? '')) ?? /^\+?[0-9 ()-]{6,}$/.test(String(phone ?? ''));
  const slotValid =
    input.isValidSlot?.(input.slot) ??
    Boolean(input.slot && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(input.slot));
  const preset = input.preset;
  return (
    (!preset.needsSlot || slotValid) &&
    (!preset.needsName || Boolean(name)) &&
    (!preset.needsEmail || selectedPartner || emailValid) &&
    (!preset.needsPartner || validPartnerInfos) &&
    (!preset.needsPhone || selectedPartner || phoneValid)
  );
}

/** `availablePresets` / `hasPresets` (self_order_service.js:1223-1241). */
export function selectAvailablePresets<
  T extends { readonly serviceAt: string; readonly useTiming: boolean },
>(input: {
  readonly presets: readonly T[];
  readonly isSessionOpened: boolean;
  readonly ordering: boolean;
  readonly serviceMode: string;
  readonly currentTableIdentifier: string | null | undefined;
  readonly kioskMode: boolean;
}): T[] {
  let presets = [...input.presets];
  if (!input.isSessionOpened && input.ordering) {
    presets = presets.filter((preset) => preset.useTiming);
  }
  if (input.serviceMode === 'dynamic_qr') {
    return presets.filter((preset) => preset.serviceAt === 'table');
  }
  return (input.currentTableIdentifier !== null && input.currentTableIdentifier !== undefined) ||
    input.kioskMode
    ? presets
    : presets.filter((preset) => preset.serviceAt !== 'table');
}
export function hasMultipleSelfOrderPresets(
  usePresets: boolean,
  availablePresets: readonly unknown[],
): boolean {
  return usePresets && availablePresets.length > 1;
}

/** `_initLanguages` (self_order_service.js:651-662). */
export function resolveFrontendLanguage<
  T extends { readonly id: number; readonly code: string; readonly name: string },
>(input: {
  readonly languages: readonly T[];
  readonly cookieLanguage: string | null | undefined;
  readonly defaultLanguage: T | null | undefined;
}): {
  readonly currentLanguage: T | null;
  readonly languages: readonly (T & { readonly displayName: string })[];
  readonly cookieCode: string;
} {
  let currentLanguage =
    input.languages.find((language) => language.code === input.cookieLanguage) ?? null;
  if (input.languages.length > 0 && !currentLanguage) {
    currentLanguage = input.defaultLanguage ?? null;
  }
  return {
    currentLanguage,
    languages: input.languages.map((language) => ({
      ...language,
      displayName: language.name.split('/').pop() || language.name,
    })),
    cookieCode: currentLanguage?.code || 'en_US',
  };
}

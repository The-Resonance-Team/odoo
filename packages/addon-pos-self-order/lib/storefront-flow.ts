// Pure storefront order-flow decisions from self_order_service.js, cart_page.js,
// landing_page.js, product_list_page.js, confirmation_page.js and payment_page.js.
// Browser navigation, IndexedDB, models and DOM remain with the caller.
// Sources: self_order_service.js:469-572,679-770,836-1045,1053-1092,1185-1289;
// cart_page.js:59-153,425-428,536-578; landing_page.js:43-110;
// product_list_page.js:90-127,154-196; confirmation_page.js:57-92,118-205;
// payment_page.js:36-38,61-88,137-144.

export interface OrderChangeEntry {
  readonly uuid: string;
  readonly qty: number;
}

export interface CartLineFacts {
  readonly uuid: string;
  readonly qty: number;
  readonly productId?: number;
  readonly productName?: string;
  readonly selfOrderAvailable?: boolean;
  readonly categoryAvailable?: boolean;
  readonly comboParentUuid?: string | null;
  readonly comboLineIds?: readonly {
    readonly selfOrderAvailable: boolean;
    readonly productName?: string;
  }[];
  readonly isTipLine?: boolean;
  readonly hasComboParent?: boolean;
}

/** `confirmOrder` stand-number navigation decision (self_order_service.js:478-486). */
export function needsTableStandNumber(input: {
  readonly service: string;
  readonly isTakeaway: boolean;
  readonly device: string;
  readonly tableStandNumber?: string | false | null;
}): boolean {
  return (
    input.service === 'table' &&
    !input.isTakeaway &&
    input.device === 'kiosk' &&
    !input.tableStandNumber
  );
}

/** `confirmOrder` navigation after draft sync (self_order_service.js:494-515). */
export function confirmOrderNavigation(input: {
  readonly payAfter: string;
  readonly hasPaymentMethod: boolean;
  readonly orderPriceIncl: number;
  readonly orderHasChanges: boolean;
  readonly accessToken: string;
}):
  | {
      readonly target: 'confirmation';
      readonly screenMode: 'order' | 'pay';
      readonly accessToken: string;
    }
  | { readonly target: 'payment' } {
  if (!(input.hasPaymentMethod && input.orderPriceIncl)) {
    const screenMode = input.orderHasChanges
      ? input.payAfter === 'meal'
        ? 'order'
        : 'pay'
      : 'pay';
    return { target: 'confirmation', screenMode, accessToken: input.accessToken };
  }
  if (input.payAfter === 'meal' && input.orderHasChanges) {
    return { target: 'confirmation', screenMode: 'order', accessToken: input.accessToken };
  }
  return { target: 'payment' };
}

/** `createNewOrder` defaults (self_order_service.js:551-572). */
export function getNewOrderDefaults(input: {
  readonly presetCount: number;
  readonly usePresets: boolean;
  readonly defaultPresetId?: number | null;
  readonly defaultPresetFiscalPositionId?: number | false | null;
  readonly defaultPresetPricelistId?: number | false | null;
  readonly configDefaultFiscalPositionId?: number | false | null;
  readonly configPricelistId?: number | false | null;
}): {
  readonly presetId: number | false;
  readonly fiscalPositionId: number | false;
  readonly pricelistId: number | false;
} {
  const autoSelectedPresets = input.presetCount === 1 && input.usePresets;
  return {
    presetId: autoSelectedPresets ? (input.defaultPresetId ?? false) : false,
    fiscalPositionId:
      (autoSelectedPresets
        ? input.defaultPresetFiscalPositionId
        : input.configDefaultFiscalPositionId) || false,
    pricelistId:
      (autoSelectedPresets ? input.defaultPresetPricelistId : input.configPricelistId) || false,
  };
}

export interface CategoryInitFacts {
  readonly id: number;
  readonly name: string;
  readonly sequence?: number;
  readonly hourAfter?: number;
  readonly hourUntil?: number;
}

export interface TemplateCategoryFacts {
  readonly id: number;
  readonly posCategIds: readonly { readonly id: number }[];
}

/** `initProducts` category grouping (self_order_service.js:586-624). */
export function planStorefrontProducts(input: {
  readonly limitCategories: boolean;
  readonly availableCategoryIds: readonly CategoryInitFacts[];
  readonly allCategories: readonly CategoryInitFacts[];
  readonly templates: readonly TemplateCategoryFacts[];
  readonly specialTemplateIds: ReadonlySet<number>;
  readonly configIfaceAvailableCategIds: readonly unknown[];
}): {
  readonly productCategories: CategoryInitFacts[];
  readonly productsByCategIds: Record<string, TemplateCategoryFacts[]>;
  readonly uncategorized?: CategoryInitFacts;
} {
  const productCategories = input.limitCategories
    ? [...input.availableCategoryIds]
    : [...input.allCategories];
  const productsByCategIds: Record<string, TemplateCategoryFacts[]> = {};
  for (const template of input.templates) {
    if (input.specialTemplateIds.has(template.id)) continue;
    for (const category of template.posCategIds) {
      (productsByCategIds[String(category.id)] ??= []).push(template);
    }
  }
  const uncategorized = input.templates.filter(
    (template) => template.posCategIds.length === 0 && !input.specialTemplateIds.has(template.id),
  );
  if (uncategorized.length > 0 && input.configIfaceAvailableCategIds.length === 0) {
    const category: CategoryInitFacts = {
      id: 0,
      name: 'Uncategorised',
      hourAfter: 0,
      hourUntil: 24,
    };
    productCategories.push(category);
    productsByCategIds['0'] = uncategorized;
    return { productCategories, productsByCategIds, uncategorized: category };
  }
  return { productCategories, productsByCategIds };
}

/** `initMobileData` ordering precondition (self_order_service.js:700-707). */
export function shouldInitializeMobileOrdering(input: {
  readonly accessToken: string | null | undefined;
  readonly isSelfSnoozed: boolean;
  readonly mode: string;
  readonly hasSession: boolean;
  readonly hasTimingPresets: boolean;
}): boolean {
  return Boolean(
    input.accessToken &&
    !input.isSelfSnoozed &&
    input.mode !== 'consultation' &&
    (input.hasSession || input.hasTimingPresets),
  );
}

/** `initMobileData` dynamic QR order selection (self_order_service.js:707-726). */
export function selectDynamicQrOrdering(input: {
  readonly orderIdentifier: string | null | undefined;
  readonly orderAccessToken?: string | null;
  readonly orderState?: string | null;
}): {
  readonly ordering: boolean;
  readonly selectedOrderUuid: string | null;
  readonly selectsOrder: boolean;
} {
  if (
    input.orderIdentifier &&
    input.orderAccessToken === input.orderIdentifier &&
    input.orderState === 'draft'
  ) {
    return { ordering: true, selectedOrderUuid: null, selectsOrder: true };
  }
  return { ordering: false, selectedOrderUuid: null, selectsOrder: false };
}

/** `initKioskData` ordering flag and session status effect. */
export function kioskOrderingEnabled(
  hasSession: boolean,
  accessToken: string | null | undefined,
): boolean {
  return Boolean(hasSession && accessToken);
}
export function kioskSessionStatusEffect(status: string): 'closed' | 'reload' {
  return status === 'closed' ? 'closed' : 'reload';
}

/** `get currentTable` / `currentTableIdentifier` (self_order_service.js:212-228). */
export function resolveCurrentTable(input: {
  readonly serviceMode: string;
  readonly orderSelfOrderingTable?: { readonly id: number; readonly identifier?: string } | null;
  readonly orderTable?: { readonly id: number; readonly identifier?: string } | null;
  readonly tableIdentifierFromUrl?: string | null;
  readonly tables: readonly { readonly id: number; readonly identifier: string }[];
}): { readonly id: number; readonly identifier?: string } | null {
  if (input.serviceMode === 'dynamic_qr') {
    return input.orderSelfOrderingTable || input.orderTable || null;
  }
  return input.tables.find((table) => table.identifier === input.tableIdentifierFromUrl) ?? null;
}
export function resolveCurrentTableIdentifier(input: {
  readonly serviceMode: string;
  readonly orderSelfOrderingTable?: { readonly identifier?: string } | null;
  readonly orderTable?: { readonly identifier?: string } | null;
  readonly tableIdentifierFromUrl?: string | null;
}): string | null {
  if (input.serviceMode === 'dynamic_qr') {
    return input.orderSelfOrderingTable?.identifier || input.orderTable?.identifier || null;
  }
  return input.tableIdentifierFromUrl ?? null;
}
export function isDynamicQrBlocked(serviceMode: string, ordering: boolean): boolean {
  return serviceMode === 'dynamic_qr' && !ordering;
}

/** `cancelOrder` backend vs local decision (self_order_service.js:772-820). */
export function cancelOrderUsesBackend(input: {
  readonly mode: string;
  readonly hasPaymentMethod: boolean;
  readonly orderIdIsNumber: boolean;
}): boolean {
  return input.mode === 'kiosk' && input.hasPaymentMethod && input.orderIdIsNumber;
}
export function shouldUpdateLastOrderChange(mode: string): boolean {
  return mode !== 'kiosk';
}
export function shouldSendDraftOrder(input: {
  readonly changesCount: number;
  readonly hasTipLine: boolean;
  readonly lineCount: number;
}): boolean {
  return !((input.changesCount === 0 && !input.hasTipLine) || input.lineCount === 0);
}

/** \`get currentOrder\` selection (self_order_service.js:518-532). */
export function selectCurrentOrder<
  T extends { readonly uuid: string; readonly state: string; readonly amountTotal: number },
>(input: {
  readonly orders: readonly T[];
  readonly selectedOrderUuid: string | null | undefined;
  readonly isAvailable: (order: T) => boolean;
}):
  | { readonly order: T; readonly selectedOrderUuid: string; readonly createNew: false }
  | { readonly order: null; readonly selectedOrderUuid: null; readonly createNew: true } {
  if (input.selectedOrderUuid) {
    const selected = input.orders.find((order) => order.uuid === input.selectedOrderUuid);
    if (selected && input.isAvailable(selected)) {
      return { order: selected, selectedOrderUuid: selected.uuid, createNew: false };
    }
  }
  const existing = input.orders.find((order) => input.isAvailable(order));
  if (existing) {
    return { order: existing, selectedOrderUuid: existing.uuid, createNew: false };
  }
  return { order: null, selectedOrderUuid: null, createNew: true };
}

/** \`getProductPriceInfo\` pricelist and display choice (self_order_service.js:1159-1183). */
export function selectProductDisplayPrice(input: {
  readonly orderPresetPricelistId?: number | false | null;
  readonly configPricelistId?: number | false | null;
  readonly ifaceTaxIncluded: string;
  readonly taxesData: { readonly total_included: number; readonly total_excluded: number };
}): { readonly pricelistId: number | false; readonly displayPrice: number } {
  return {
    pricelistId: input.orderPresetPricelistId || input.configPricelistId || false,
    displayPrice:
      input.ifaceTaxIncluded === 'total'
        ? input.taxesData.total_included
        : input.taxesData.total_excluded,
  };
}
export function isTaxesIncludedInPrice(ifaceTaxIncluded: string): boolean {
  return ifaceTaxIncluded === 'total';
}

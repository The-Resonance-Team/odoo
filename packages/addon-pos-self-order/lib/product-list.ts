// Pure product-list, landing, product, optional-product, number-popup and
// language-page decisions. Router, Owl state, models and DOM stay with the caller.
// Sources: product_list_page.js:62-74,90-196; product_page.js:47-131;
// optional_product_page.js:34-65; product_card.js:51-97; landing_page.js:43-110;
// number_popup.js:27-51; language_popup.js:26-43.

import type { CartLineLike } from './cart';
import { formatProductName, showComboSelectionPage } from './product-selection';

export function cartDisplayTaxes(taxesIncluded: boolean): boolean {
  return !taxesIncluded;
}

/** Product list quantity-by-template map (product_list_page.js:62-74). */
export function cartQuantityByProductTemplateId(
  lines: readonly CartLineLike[],
): Record<string, number> {
  const quantities: Record<string, number> = {};
  for (const line of lines) {
    if (line.comboParentId) continue;
    const templateId = line.productTmplId;
    if (templateId === undefined || templateId === null) continue;
    quantities[String(templateId)] =
      (quantities[String(templateId)] || 0) + (line.changes?.qty ?? line.qty);
  }
  return quantities;
}

export interface CategoryNode {
  readonly id: number;
  readonly parentId?: number | null;
  readonly children?: readonly CategoryNode[];
}

export function getTopCategories<T extends CategoryNode>(availableCategories: readonly T[]): T[] {
  return availableCategories.filter((category) => !category.parentId);
}

export function selectProductListInitCategory<T extends CategoryNode>(input: {
  readonly initCategories: boolean;
  readonly topCategories: readonly T[];
  readonly currentCategory: T | null | undefined;
}): T | null | undefined {
  return input.initCategories && input.topCategories.length > 0
    ? input.topCategories[0]
    : input.currentCategory;
}

/** `getSubCategories` (product_list_page.js:162-175). */
export function getProductListSubCategories<T extends CategoryNode>(input: {
  readonly isKiosk: boolean;
  readonly selectedCategory: T | null | undefined;
  readonly categories?: readonly T[];
  readonly isCategoryAvailable: (id: number) => boolean;
}): T[] {
  if (!input.isKiosk || !input.selectedCategory) return [];
  const parent = input.selectedCategory.parentId
    ? (input.categories?.find((category) => category.id === input.selectedCategory!.parentId) ??
      input.selectedCategory)
    : input.selectedCategory;
  const parentId = input.selectedCategory.parentId ?? input.selectedCategory.id;
  const children: readonly T[] =
    (parent.children as readonly T[] | undefined) ??
    input.categories?.filter((category) => category.parentId === parentId) ??
    [];
  return children.filter((category) => input.isCategoryAvailable(category.id));
}

export function getProductListCategories<T extends CategoryNode>(input: {
  readonly isKiosk: boolean;
  readonly selectedCategory: T | null | undefined;
  readonly topCategories: readonly T[];
}): T[] {
  if (input.isKiosk) return input.selectedCategory ? [input.selectedCategory] : [];
  return [...input.topCategories];
}

/** `getProducts` (product_list_page.js:188-196). */
export function getCategoryProducts<T extends { readonly selfOrderAvailable: boolean }>(input: {
  readonly category: {
    readonly id: number;
    readonly associatedProducts?: readonly T[];
  };
  readonly productsByCategIds: Readonly<Record<string, readonly T[]>>;
  readonly isProductAvailable: (product: T) => boolean;
}): T[] {
  return (
    input.category.associatedProducts ??
    input.productsByCategIds[String(input.category.id)] ??
    []
  ).filter((product) => product.selfOrderAvailable && input.isProductAvailable(product));
}

/** Product list `total` (product_list_page.js:118-127). */
export function productListTotal(input: {
  readonly orderLineNotSend: {
    readonly count: number;
    readonly priceWithTax: number;
    readonly priceWithoutTax: number;
  };
  readonly ifaceTaxIncluded: string;
}): { readonly count: number; readonly price: number } {
  return {
    count: input.orderLineNotSend.count,
    price:
      input.ifaceTaxIncluded === 'total'
        ? input.orderLineNotSend.priceWithTax
        : input.orderLineNotSend.priceWithoutTax,
  };
}

/** Landing page helpers (landing_page.js:43-110). */
export function getDraftOrders<
  T extends { readonly accessToken?: string | null; readonly state: string },
>(orders: readonly T[]): T[] {
  return orders.filter((order) => Boolean(order.accessToken) && order.state === 'draft');
}
export function landingClickMyOrderTarget(hasDraftOrder: boolean): 'cart' | 'orderHistory' {
  return hasDraftOrder ? 'cart' : 'orderHistory';
}
export function landingCustomLinkTarget(linkUrl: string): 'customLink' | 'products' {
  const parts = linkUrl.split('/');
  return parts[parts.length - 1] === 'products' ? 'products' : 'customLink';
}
export function landingShowMyOrderButton(input: {
  readonly ordering: boolean;
  readonly orders: readonly { readonly accessToken?: string | null }[];
}): boolean {
  return Boolean(input.ordering && input.orders.find((order) => order.accessToken));
}

/** ProductCard `selectProduct` navigation (product_card.js:51-97). */
export function productCardSelectOutcome<
  T extends {
    readonly selfOrderAvailable: boolean;
    readonly isCombo?: () => boolean;
    readonly isConfigurableForSelfOrder?: boolean;
    readonly posOptionalProductIds?: readonly unknown[];
  },
>(input: {
  readonly product: T;
  readonly hasCustomSelectHandler: boolean;
  readonly isProductAvailable: boolean;
  readonly isProductSnoozed: boolean;
  readonly ordering: boolean;
  readonly redirectPage?: string | null;
  readonly comboShow?: boolean;
}):
  | { readonly action: 'custom_handler' }
  | { readonly action: 'none' }
  | { readonly action: 'combo_selection' }
  | { readonly action: 'add_combo_to_cart' }
  | { readonly action: 'add_to_cart' }
  | { readonly action: 'navigate_product' }
  | { readonly action: 'navigate_optional' } {
  if (input.hasCustomSelectHandler) return { action: 'custom_handler' };
  const product = input.product;
  if (!product.selfOrderAvailable || !input.isProductAvailable || input.isProductSnoozed) {
    return { action: 'none' };
  }
  if (product.isCombo?.()) {
    return input.comboShow ? { action: 'combo_selection' } : { action: 'add_combo_to_cart' };
  }
  const isConfigurable = Boolean(product.isConfigurableForSelfOrder);
  if (isConfigurable) return { action: 'navigate_product' };
  const optionalCount = product.posOptionalProductIds?.length ?? 0;
  if (input.ordering) {
    return {
      action: optionalCount > 0 && !input.redirectPage ? 'navigate_optional' : 'add_to_cart',
    };
  }
  if (optionalCount > 0 && !input.redirectPage) return { action: 'navigate_optional' };
  return { action: 'none' };
}

/** Optional product page (optional_product_page.js:34-65). */
export function getOptionalProducts<T extends { readonly selfOrderAvailable: boolean }>(
  products: readonly T[],
  isProductAvailable: (product: T) => boolean,
): T[] {
  return products.filter((product) => product.selfOrderAvailable && isProductAvailable(product));
}
export function isOptionalProductSelected(qtyById: Readonly<Record<string, number>>): boolean {
  return Object.values(qtyById).some((qty) => qty > 0);
}
export function incrementOptionalProductQty(
  qtyById: Readonly<Record<string, number>>,
  productId: number,
): { readonly qtyById: Record<string, number>; readonly newQty: number } {
  const next = { ...qtyById };
  next[String(productId)] = (next[String(productId)] || 0) + 1;
  return { qtyById: next, newQty: next[String(productId)]! };
}

/** Product page (product_page.js:47-137). */
export function productPageChangeQuantity(currentQty: number, increase: boolean): number {
  if (!increase && currentQty === 1) return currentQty;
  return increase ? currentQty + 1 : currentQty - 1;
}
export function productPageHasMissingAttributeValues(input: {
  readonly hasSelection: boolean;
  readonly missingAttribute: unknown;
}): boolean {
  if (!input.hasSelection) return true;
  return Boolean(input.missingAttribute);
}
export function productPageAddToCartEnabled(input: {
  readonly isProductAvailable: boolean;
  readonly hasMissingAttributeValues: boolean;
  readonly isArchivedCombination: boolean;
}): boolean {
  return (
    input.isProductAvailable && !input.hasMissingAttributeValues && !input.isArchivedCombination
  );
}
export function productPageGetSelectedAttributesValues(
  selection:
    | { readonly getAllSelectedAttributeValuesIds: () => readonly number[] }
    | null
    | undefined,
): readonly number[] {
  return selection?.getAllSelectedAttributeValuesIds() || [];
}
export function productPageFormatName(product: Parameters<typeof formatProductName>[0]): string {
  return formatProductName(product);
}

/** Combo page preselection helper shape (combo_page.js:132-173). */
export function comboPreselectChoiceIndex(
  combos: readonly { readonly id: number }[],
  comboId: number,
): number {
  return combos.findIndex((combo) => combo.id === comboId);
}

/** Product template combo selection re-export used by product pages. */
export { showComboSelectionPage };

/** NumberPopup `input` (number_popup.js:31-47). */
export function applyNumberPopupInput(
  state: { readonly buffer: string; readonly isInitial: boolean },
  value: number | string,
  decimalPoint: string,
): { readonly buffer: string; readonly isInitial: boolean } {
  let buffer = state.buffer;
  let isInitial = state.isInitial;
  if (isInitial && value !== 'Backspace') {
    buffer = '';
    isInitial = false;
  }
  if (value === 'Backspace') {
    return { buffer: buffer.slice(0, -1), isInitial: false };
  }
  const valueToAdd = value === decimalPoint ? '.' : String(value);
  if (valueToAdd === '.' && buffer.includes('.')) return { buffer, isInitial };
  return { buffer: buffer + valueToAdd, isInitial };
}

/** Language popup prefix removal (language_popup.js:26-43). */
export function languageSwitchPath(
  currentPath: string,
  currentLanguageCode: string,
): string | null {
  const fullLangCode = currentLanguageCode.toLowerCase();
  const baseLangCode = fullLangCode.split('_')[0]!;
  const pattern = new RegExp(`^/(?:${fullLangCode}|${baseLangCode})(/|$)`, 'i');
  if (!pattern.test(currentPath)) return null;
  return currentPath.replace(pattern, '/');
}

/** Product search/barcode warnings (self_order_service.js:158-187). */
export function barcodeScanOutcome(input: {
  readonly ordering: boolean;
  readonly productFound: boolean;
  readonly productSelfOrderAvailable?: boolean;
}):
  | { readonly action: 'denied'; readonly message: string }
  | { readonly action: 'not_found'; readonly message: string }
  | { readonly action: 'unavailable'; readonly message: string }
  | { readonly action: 'open' } {
  if (!input.ordering) return { action: 'denied', message: "We're currently closed" };
  if (!input.productFound) return { action: 'not_found', message: 'Product not found' };
  if (!input.productSelfOrderAvailable) {
    return { action: 'unavailable', message: 'Product is not available' };
  }
  return { action: 'open' };
}

// Pure product/variant/combo selection helpers ported from card_utils.js,
// product_template.js and combo_page.js. Models, pricing callbacks and Owl state
// stay with the caller.
// Sources: odoo-old/addons/pos_self_order/static/src/app/services/card_utils.js:36-85;
// static/src/app/models/product_template.js:5-37; static/src/app/utils.js:1-5;
// static/src/app/pages/combo_page/combo_page.js:54-63,212-310.

export interface VariantValueRef {
  readonly id: number;
}

export interface VariantProduct {
  readonly id: number;
  readonly productTemplateId: number;
  readonly productTemplateVariantValueIds: readonly VariantValueRef[];
}

export interface ProductAttributeLine {
  readonly id: number;
  readonly createVariant: string;
  readonly displayType: string;
  readonly productTemplateValueIds: readonly {
    readonly id: number;
    readonly isCustom?: boolean;
    readonly priceExtra?: number;
    readonly name?: string;
  }[];
}

export interface ProductTemplateFacts {
  readonly id: number;
  readonly attributeLines: readonly ProductAttributeLine[];
  readonly productVariantIds: readonly VariantProduct[];
  readonly isConfigurable?: boolean;
}

/** `getProductVariantByAttributes` (card_utils.js:36-45). */
export function getProductVariantByAttributes(
  products: readonly VariantProduct[],
  productTemplate: { readonly id: number },
  selectedAttributes: readonly unknown[] | Readonly<Record<string, unknown>>,
): VariantProduct | undefined {
  const selectedValues = Array.isArray(selectedAttributes)
    ? selectedAttributes
    : Object.values(selectedAttributes);
  return products.find(
    (product) =>
      product.productTemplateId === productTemplate.id &&
      product.productTemplateVariantValueIds.length > 0 &&
      product.productTemplateVariantValueIds.every((ptav) =>
        selectedValues.some((value) =>
          typeof value === 'number' || typeof value === 'string'
            ? ptav.id === Number(value)
            : false,
        ),
      ),
  );
}

/** `getBestMatchingVariant` (card_utils.js:47-62). */
export function getBestMatchingVariant(
  products: readonly VariantProduct[],
  productTemplate: ProductTemplateFacts,
  selectedAttributes: readonly unknown[] | Readonly<Record<string, unknown>>,
): VariantProduct | undefined {
  const variant = getProductVariantByAttributes(products, productTemplate, selectedAttributes);
  if (variant) return variant;
  const hasSingleCombination = productTemplate.attributeLines.every(
    (line) => line.createVariant === 'no_variant' || line.productTemplateValueIds.length === 1,
  );
  return hasSingleCombination ? productTemplate.productVariantIds[0] : undefined;
}

export interface AttributeValueWithPrice {
  readonly id: number;
  readonly priceExtra?: number;
  readonly attribute?: { readonly createVariant?: string };
  readonly createVariant?: string;
}

/** `getAttributeValues` (card_utils.js:64-76). */
export function getAttributeValues<T extends { readonly id: number }>(
  selectedValues: Readonly<Record<string, unknown>>,
  getPtav: (id: number) => T,
): T[] {
  const result: T[] = [];
  for (const options of Object.values(selectedValues)) {
    const entries = Object.entries(
      typeof options === 'object' && options !== null
        ? (options as Record<string, unknown>)
        : { [String(options)]: true },
    ).filter(([, isSelected]) => isSelected);
    for (const [optionId] of entries) result.push(getPtav(Number(optionId)));
  }
  return result;
}

/** `getAttributeValuesExtraPrice` (card_utils.js:78-85). */
export function getAttributeValuesExtraPrice(
  attributeValues: readonly AttributeValueWithPrice[],
): number {
  return attributeValues.reduce((total, attrVal) => {
    const createVariant = attrVal.attribute?.createVariant ?? attrVal.createVariant;
    if (createVariant !== 'always') total += attrVal.priceExtra ?? 0;
    return total;
  }, 0);
}

/** `formatProductName` (utils.js:1-5). */
export function formatProductName(product: {
  readonly name: string;
  readonly productTemplateAttributeValueIds?: readonly { readonly name: string }[];
}): string {
  const attributes = product.productTemplateAttributeValueIds?.map((value) => value.name).join(',');
  return attributes ? `${product.name} (${attributes})` : product.name;
}

/** `ProductTemplate.isConfigurableForSelfOrder` (product_template.js:6-13). */
export function isConfigurableForSelfOrder(
  template: {
    readonly isConfigurable?: boolean;
    readonly attributeLines: readonly {
      readonly attribute: { readonly displayType: string };
      readonly productTemplateValueIds: readonly unknown[];
    }[];
  },
  mode: string,
): boolean {
  if (mode !== 'kiosk') return Boolean(template.isConfigurable);
  return template.attributeLines.some(
    (line) => line.productTemplateValueIds.length > 1 || line.attribute.displayType === 'multi',
  );
}

export interface ComboSelectionCombo {
  readonly id: number;
  readonly qtyMax: number;
  readonly comboItemIds: readonly {
    readonly id: number;
    readonly productId?: { readonly isConfigurableForSelfOrder?: boolean };
  }[];
}

export interface SelectedComboChoice {
  readonly combo_item_id: { readonly id: number } | undefined;
  readonly qty: 1;
  readonly configuration: {
    readonly attribute_custom_values: readonly unknown[];
    readonly attribute_value_ids: readonly number[];
    readonly price_extra: 0;
  };
}

/** `ProductTemplate.showComboSelectionPage` (product_template.js:15-36). */
export function showComboSelectionPage(template: {
  readonly comboIds: readonly ComboSelectionCombo[];
}): { readonly show: boolean; readonly selectedCombos: readonly SelectedComboChoice[] } {
  const selectedCombos: SelectedComboChoice[] = [];
  for (const combo of template.comboIds) {
    const items = combo.comboItemIds;
    if (items.length > 1 || combo.qtyMax > 1 || items[0]?.productId?.isConfigurableForSelfOrder) {
      return { show: true, selectedCombos: [] };
    }
    selectedCombos.push({
      combo_item_id: items[0],
      qty: 1,
      configuration: {
        attribute_custom_values: [],
        attribute_value_ids: [],
        price_extra: 0,
      },
    });
  }
  return { show: false, selectedCombos };
}

export interface ComboChoiceFacts {
  readonly id: number;
  readonly qtyMax: number;
  readonly qtyFree: number;
  readonly comboItemIds: readonly {
    readonly id: number;
    readonly productId: {
      readonly attributeLines: readonly unknown[];
      readonly isCombo?: () => boolean;
    };
  }[];
}

/** ComboPage `comboChoices` (combo_page.js:54-63). */
export function getComboChoices(combos: readonly ComboChoiceFacts[]): ComboChoiceFacts[] {
  return combos.filter(
    (combo) =>
      combo.qtyMax > 1 ||
      combo.comboItemIds.length > 1 ||
      (combo.comboItemIds.some((item) => item.productId.attributeLines.length !== 0) &&
        !combo.comboItemIds.every((item) => item.productId.isCombo?.())),
  );
}

/** ComboPage `hasAttribute` (combo_page.js:212-220). */
export function comboItemHasAttribute(
  product: {
    readonly attributeLines: readonly {
      readonly createVariant: string;
      readonly productTemplateValueIds: readonly { readonly isCustom?: boolean }[];
    }[];
  },
  isKiosk: boolean,
): boolean {
  return product.attributeLines.some((line) => {
    if (line.createVariant !== 'no_variant') return false;
    return line.productTemplateValueIds.some((value) => !(isKiosk && value.isCustom));
  });
}

export interface ComboChoiceState {
  readonly selectedItems?: Readonly<Record<string, { readonly qty: number }>>;
  readonly selectedItemsOrder?: readonly (number | string)[];
}

/** ComboPage `getExtraQtyForItem` (combo_page.js:253-273). */
export function getComboExtraQtyForItem(
  itemId: number | string,
  choice: { readonly qtyFree: number },
  choiceState: ComboChoiceState,
  showZero = false,
): number {
  if (choice.qtyFree === 0) {
    return showZero ? choiceState.selectedItems?.[String(itemId)]?.qty || 0 : 0;
  }
  const order = choiceState.selectedItemsOrder;
  if (!order || !order.includes(itemId)) return 0;
  const extraItems = order.slice(choice.qtyFree);
  return extraItems.filter((selectedItem) => selectedItem === itemId).length;
}

export interface ComboSelectionEntry {
  readonly combo_item_id: {
    readonly id: number;
    readonly combo_id: { readonly base_price: number };
  };
  readonly configuration?: {
    readonly attribute_value_ids: readonly number[];
  };
}

/** ComboPage `getBasePriceForItem` (combo_page.js:275-297). */
export function getComboBasePriceForItem(
  item: { readonly id: number; readonly extraPrice?: number },
  comboSelection: readonly ComboSelectionEntry[],
  getAttributePriceExtra: (id: number) => number | undefined,
): { readonly pricePerExtra: number; readonly pricePerUnit: number } {
  const selection = comboSelection.find((entry) => entry.combo_item_id.id === item.id);
  if (!selection || !selection.configuration) {
    return { pricePerExtra: 0, pricePerUnit: 0 };
  }
  let attributeExtraPrice = item.extraPrice || 0;
  for (const attributeId of selection.configuration.attribute_value_ids) {
    attributeExtraPrice += getAttributePriceExtra(attributeId) || 0;
  }
  return {
    pricePerExtra: selection.combo_item_id.combo_id.base_price,
    pricePerUnit: attributeExtraPrice,
  };
}

/** ComboPage `getExtraPriceForItem` (combo_page.js:299-309). */
export function getComboExtraPriceForItem(
  item: {
    readonly id: number;
    readonly extraPrice?: number;
    readonly comboQtyFree: number;
  },
  choice: { readonly qtyFree: number },
  choiceState: ComboChoiceState,
  comboSelection: readonly ComboSelectionEntry[],
  getAttributePriceExtra: (id: number) => number | undefined,
  showZero = false,
): number {
  const itemQty =
    showZero || item.comboQtyFree > 0 ? choiceState.selectedItems?.[String(item.id)]?.qty || 0 : 0;
  const extraQty = getComboExtraQtyForItem(item.id, choice, choiceState, showZero);
  const basePrice = getComboBasePriceForItem(item, comboSelection, getAttributePriceExtra);
  return extraQty * basePrice.pricePerExtra + itemQty * basePrice.pricePerUnit;
}

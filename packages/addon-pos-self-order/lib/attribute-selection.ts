// Pure attribute-selection state and price-extra helpers ported from
// pos_self_order's attribute_selection_helper.js and attribute_selection.js.
// No Owl component or recordset is involved.
// Sources: odoo-old/addons/pos_self_order/static/src/app/components/attribute_selection/attribute_selection_helper.js:1-74;
// attribute_selection.js:38-67,109-118.

export interface SelectionValue {
  readonly id: number;
  readonly isCustom?: boolean;
  readonly priceExtra?: number;
  readonly name?: string;
}

export interface SelectionAttribute {
  readonly id: number;
  readonly displayType: string;
  readonly createVariant?: string;
  readonly productTemplateValueIds: readonly SelectionValue[];
}

export interface CustomAttributeValue {
  readonly custom_product_template_attribute_value_id: number;
  custom_value: string;
}

/** AttributeSelectionHelper (attribute_selection_helper.js:1-74). */
export class AttributeSelectionHelper {
  readonly selectedValues: Record<number, Set<number>> = {};
  readonly customValues: Record<number, Record<number, CustomAttributeValue>> = {};
  readonly availableAttributes: ReadonlySet<number>;

  constructor(selfOrder: unknown, availableAttributes: readonly { readonly id: number }[]) {
    void selfOrder;
    this.availableAttributes = new Set(availableAttributes.map((attribute) => attribute.id));
  }

  getCustomValue(
    attribute: SelectionAttribute,
    value: SelectionValue,
  ): CustomAttributeValue | null {
    if (!value.isCustom || attribute.displayType === 'multi') return null;
    this.customValues[attribute.id] ??= {};
    this.customValues[attribute.id]![value.id] ??= {
      custom_product_template_attribute_value_id: value.id,
      custom_value: '',
    };
    return this.customValues[attribute.id]![value.id]!;
  }

  getAllCustomValues(): Record<string, CustomAttributeValue> {
    return Object.fromEntries(
      Object.values(this.customValues).flatMap((value) => Object.entries(value)),
    );
  }

  getSelectedValues(attribute: SelectionAttribute): Set<number> {
    this.selectedValues[attribute.id] ??= new Set();
    return this.selectedValues[attribute.id]!;
  }

  isValueSelected(attribute: SelectionAttribute, value: SelectionValue): boolean {
    return this.getSelectedValues(attribute).has(value.id);
  }

  hasValueSelected(attribute: SelectionAttribute): boolean {
    return this.getSelectedValues(attribute).size > 0;
  }

  getSelectedValue(attribute: SelectionAttribute): number | undefined {
    return this.getSelectedValues(attribute).values().next().value;
  }

  selectAttribute(
    attribute: SelectionAttribute,
    value: SelectionValue,
    onSelection: (
      singleSelection: boolean,
      attribute: SelectionAttribute,
      value: SelectionValue,
    ) => void = () => {},
  ): void {
    const isMultiSelection = attribute.displayType === 'multi';
    const values = this.getSelectedValues(attribute);
    if (values.has(value.id)) {
      values.delete(value.id);
    } else {
      if (!isMultiSelection) values.clear();
      values.add(value.id);
      onSelection(!isMultiSelection, attribute, value);
    }
  }

  getMissingAttributeValue(
    attributes: readonly SelectionAttribute[],
  ): SelectionAttribute | undefined {
    return attributes.find(
      (attr) =>
        this.availableAttributes.has(attr.id) &&
        attr.displayType !== 'multi' &&
        !this.hasValueSelected(attr),
    );
  }

  getAllSelectedAttributeValuesIds(): number[] {
    return Object.values(this.selectedValues).flatMap((value) => [...value]);
  }

  getSelectedAttributeValues(attribute: SelectionAttribute): SelectionValue[] {
    return attribute.productTemplateValueIds.filter((value) =>
      this.isValueSelected(attribute, value),
    );
  }
}

/** `availableAttributeValue` (attribute_selection.js:38-50). */
export function getAvailableAttributeValues(
  attribute: SelectionAttribute,
  options: { readonly isKiosk: boolean; readonly isCombo: boolean },
): SelectionValue[] {
  const createVariant = attribute.createVariant;
  return attribute.productTemplateValueIds.filter((value) => {
    if (options.isKiosk && value.isCustom) return false;
    if (options.isCombo) return createVariant === 'no_variant';
    return true;
  });
}

/** `getCustomSelectedValue` (attribute_selection.js:52-67). */
export function getCustomSelectedValue(
  attribute: SelectionAttribute,
  selection: AttributeSelectionHelper,
  getValueById: (id: number) => SelectionValue | undefined,
): SelectionValue | null {
  if (attribute.displayType === 'multi') return null;
  const valueId = selection.getSelectedValue(attribute);
  if (valueId === undefined) return null;
  const value = getValueById(valueId);
  return value?.isCustom ? value : null;
}

/** `shouldShowPriceExtra` (attribute_selection.js:109-112). */
export function shouldShowPriceExtra(
  priceExtra: number,
  currencyIsZero: (value: number) => boolean,
): boolean {
  return !currencyIsZero(priceExtra);
}

/** `formatExtraPrice` (attribute_selection.js:114-118). */
export function formatExtraPrice(
  priceExtra: number,
  formatMonetary: (amount: number) => string,
): string {
  const sign = priceExtra < 0 ? '- ' : '+ ';
  return sign + formatMonetary(Math.abs(priceExtra));
}

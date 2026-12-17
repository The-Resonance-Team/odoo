// sale.order.line extension (odoo-old/addons/sale_management/models/
// sale_order_line.py):
//   _can_be_saved_as_template   :74-77
//   _is_line_optional          :79-89
//   _can_be_edited_on_portal   :91-92
//   _prepare_template_line_values :94-137
//
// save_section_template (:17-70) creates and writes templates, so it stays
// out of scope. The section walk and the portal request stay in the caller.

export interface CanBeSavedAsTemplateInput {
  readonly displayType: string | false | null;
  /** _is_product_line(). */
  readonly isProductLine: boolean;
  readonly productType: string | false | null;
  readonly hasComboItemId: boolean;
}

/**
 * _can_be_saved_as_template: a display line, or a product line that is not a
 * combo or combo item.
 */
export function canBeSavedAsTemplate(input: CanBeSavedAsTemplateInput): boolean {
  return (
    Boolean(input.displayType) ||
    (input.isProductLine && input.productType !== 'combo' && !input.hasComboItemId)
  );
}

export interface LineOptionalInput {
  readonly hasParent: boolean;
  readonly parentIsOptional: boolean;
  readonly parentDisplayType: string | false | null;
  readonly grandparentIsOptional: boolean;
}

/**
 * _is_line_optional: a line is optional under an optional (sub)section, or
 * under a subsection of an optional section.
 */
export function isLineOptional(input: LineOptionalInput): boolean {
  if (!input.hasParent) return false;
  return (
    input.parentIsOptional ||
    (input.parentDisplayType === 'line_subsection' && input.grandparentIsOptional)
  );
}

/** _can_be_edited_on_portal: the base decision and the line being optional. */
export function canBeEditedOnPortal(baseResult: boolean, lineIsOptional: boolean): boolean {
  return baseResult && lineIsOptional;
}

export type SetCommand = readonly [6, 0, readonly bigint[]];
export type CreateCommand = readonly [0, 0, Readonly<Record<string, unknown>>];

export interface TemplateLineValuesInput {
  readonly sequence: number;
  readonly name: string;
  readonly productId: bigint | null;
  readonly productUomQty: number;
  readonly productUomId: bigint | null;
  readonly displayType: string | false | null;
  readonly isOptional: boolean;
  readonly collapseComposition: boolean;
  readonly collapsePrices: boolean;
  readonly sectionQty: number | null;
  readonly sectionUomId: bigint | null;
  readonly noVariantAttributeValueIds: readonly bigint[];
  readonly customAttributeValues: readonly {
    readonly ptavId: bigint | null;
    readonly customValue: string;
  }[];
  /** Productless branch: tax ids. */
  readonly taxIds: readonly (number | string)[];
  readonly discount: number;
  readonly priceUnit: number;
}

export interface PreparedTemplateLineValues {
  readonly sequence: number;
  readonly name: string;
  readonly product_id: bigint | null;
  readonly product_uom_qty: number;
  readonly product_uom_id: bigint | null;
  readonly display_type: string | false | null;
  readonly is_optional: boolean;
  readonly collapse_composition: boolean;
  readonly collapse_prices: boolean;
  readonly section_qty: number | null;
  readonly section_uom_id: bigint | null;
  readonly product_no_variant_attribute_value_ids: readonly SetCommand[];
  readonly product_custom_attribute_value_ids: readonly CreateCommand[];
  readonly tax_ids?: readonly (readonly [6, 0, readonly (number | string)[]])[];
  readonly discount?: number;
  readonly price_unit?: number;
}

/**
 * _prepare_template_line_values: the line fields copied to a template line;
 * a productless line also copies its taxes, discount and price.
 */
export function prepareTemplateLineValues(
  input: TemplateLineValuesInput,
): PreparedTemplateLineValues {
  const base = {
    sequence: input.sequence,
    name: input.name,
    product_id: input.productId,
    product_uom_qty: input.productUomQty,
    product_uom_id: input.productUomId,
    display_type: input.displayType,
    is_optional: input.isOptional,
    collapse_composition: input.collapseComposition,
    collapse_prices: input.collapsePrices,
    section_qty: input.sectionQty,
    section_uom_id: input.sectionUomId,
    product_no_variant_attribute_value_ids: [
      [6, 0, [...input.noVariantAttributeValueIds]],
    ] as const,
    product_custom_attribute_value_ids: input.customAttributeValues.map((value): CreateCommand => [
      0,
      0,
      {
        custom_product_template_attribute_value_id: value.ptavId,
        custom_value: value.customValue,
      },
    ]),
  };
  if (input.productId !== null) return base;
  return {
    ...base,
    tax_ids: [[6, 0, [...input.taxIds]]],
    discount: input.discount,
    price_unit: input.priceUnit,
  };
}

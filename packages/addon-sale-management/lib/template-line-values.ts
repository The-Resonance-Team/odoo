// sale.order.template.line value helpers (odoo-old/addons/
// sale_management/models/sale_order_template_line.py):
//   _compute_custom_attribute_values :218-230
//   _compute_no_variant_attribute_values :232-244
//   _compute_product_uom_id       :251-260
//   _compute_parent_id            :262-281
//   _compute_section_qty          :288-294
//   _compute_section_uom_id       :296-303
//   create                        :329-334
//   write                         :336-346
//   _prepare_order_line_values    :355-412
//
// The ORM reads and writes stay in the caller: products, attribute values,
// taxes and currencies arrive as plain ids and names.

import { mapTax } from '@odoo/pkg-tax/fiscal-position';

import type { FiscalPositionInput, MappedTaxInput } from '@odoo/pkg-tax/fiscal-position';
import type { OpaqueId } from '@odoo/pkg-tax';

export interface CustomValueRef {
  readonly id: bigint;
  readonly ptavId: bigint | null;
}

export interface CustomValueFilterInput {
  readonly productId: bigint | null;
  readonly customValues: readonly CustomValueRef[];
  /** valid_product_template_attribute_line_ids.product_template_value_ids. */
  readonly validValueIds: readonly bigint[];
}

/**
 * _compute_custom_attribute_values: a productless line clears its custom
 * values; otherwise the values whose attribute value is no longer valid are
 * removed. Returns the ids that remain.
 */
export function filterCustomAttributeValues(input: CustomValueFilterInput): readonly bigint[] {
  if (input.productId === null) return [];
  const valid = new Set(input.validValueIds);
  return input.customValues
    .filter((value) => value.ptavId !== null && valid.has(value.ptavId))
    .map((value) => value.id);
}

export interface NoVariantValueRef {
  readonly id: bigint;
  /** ptav._origin id. */
  readonly originId: bigint | null;
}

export interface NoVariantValueFilterInput {
  readonly productId: bigint | null;
  readonly values: readonly NoVariantValueRef[];
  readonly validValueIds: readonly bigint[];
}

/** _compute_no_variant_attribute_values: the same filter on the origin attribute values. */
export function filterNoVariantAttributeValues(
  input: NoVariantValueFilterInput,
): readonly bigint[] {
  if (input.productId === null) return [];
  const valid = new Set(input.validValueIds);
  return input.values
    .filter((value) => value.originId !== null && valid.has(value.originId))
    .map((value) => value.id);
}

export interface ProductUomIdInput {
  readonly displayType: string | false | null;
  readonly productId: bigint | null;
  /** product_id.uom_id. */
  readonly productUomId: bigint | null;
  /** product.template._default_uom_id(). */
  readonly defaultUnitUomId: bigint;
}

/**
 * _compute_product_uom_id: a display line has none, a productless line gets
 * the default unit and a product line the product's unit.
 */
export function computeTemplateLineProductUomId(input: ProductUomIdInput): bigint | null {
  if (input.displayType) return null;
  if (input.productId === null) return input.defaultUnitUomId;
  return input.productUomId;
}

export interface TemplateSectionLine {
  readonly id: bigint;
  readonly displayType: string | false | null;
  readonly sequence: number;
}

export interface TemplateLineGroup {
  readonly templateId: bigint | null;
  /** Every line of the template, in any order (sorted by sequence here). */
  readonly lines: readonly TemplateSectionLine[];
}

export interface ParentIdsInput {
  readonly groups: readonly TemplateLineGroup[];
  /** The lines being computed (Odoo's option_lines = set(self)). */
  readonly optionIds: readonly bigint[];
}

/**
 * _compute_parent_id: within each template, a line's parent is the last
 * subsection else the last section before it (sorted by sequence); a
 * subsection's parent is the last section. Only the lines being computed get
 * an entry; a line without a template gets null.
 */
export function computeParentIds(input: ParentIdsInput): ReadonlyMap<bigint, bigint | null> {
  const optionIds = new Set(input.optionIds);
  const parents = new Map<bigint, bigint | null>();
  for (const group of input.groups) {
    if (group.templateId === null) {
      for (const line of group.lines) {
        if (optionIds.has(line.id)) parents.set(line.id, null);
      }
      continue;
    }
    let lastSection: TemplateSectionLine | null = null;
    let lastSubsection: TemplateSectionLine | null = null;
    const sorted = [...group.lines].sort((left, right) => left.sequence - right.sequence);
    for (const line of sorted) {
      if (line.displayType === 'line_section') {
        lastSection = line;
        if (optionIds.has(line.id)) parents.set(line.id, null);
        lastSubsection = null;
      } else if (line.displayType === 'line_subsection') {
        if (optionIds.has(line.id)) parents.set(line.id, lastSection?.id ?? null);
        lastSubsection = line;
      } else if (optionIds.has(line.id)) {
        parents.set(line.id, lastSubsection?.id ?? lastSection?.id ?? null);
      }
    }
  }
  return parents;
}

/** _compute_section_qty: a section or subsection has quantity 1, others Odoo False (null; stored 0.0). */
export function computeSectionQty(displayType: string | false | null): number | null {
  return displayType === 'line_section' || displayType === 'line_subsection' ? 1 : null;
}

/** _compute_section_uom_id: a section or subsection gets the unit UoM, others none. */
export function computeSectionUomId(
  displayType: string | false | null,
  defaultUnitUomId: bigint,
): bigint | null {
  return displayType === 'line_section' || displayType === 'line_subsection'
    ? defaultUnitUomId
    : null;
}

export interface DisplayTypeDefaultsInput {
  readonly vals: Readonly<Record<string, unknown>>;
  /** default_get(['display_type'])['display_type']. */
  readonly defaultDisplayType: string | false | null;
}

/**
 * create: a display line clears its product, quantity and UoM. Odoo's
 * vals.get('display_type', default) keeps an explicit falsy value.
 */
export function applyDisplayTypeDefaults(input: DisplayTypeDefaultsInput): Record<string, unknown> {
  const displayType =
    'display_type' in input.vals ? input.vals.display_type : input.defaultDisplayType;
  if (!displayType) return { ...input.vals };
  return { ...input.vals, product_id: null, product_uom_qty: 0, product_uom_id: null };
}

export const DISPLAY_TYPE_CHANGE_ERROR =
  'You cannot change the type of a sale quote line. Instead you should delete the current line and create a new line of the proper type.';

export interface DisplayTypeChangeInput {
  /** display_type of the lines being written. */
  readonly currentDisplayTypes: readonly (string | false | null)[];
  readonly newDisplayType: string | false | null;
}

/**
 * write: changing the display type of an existing line is forbidden. Returns
 * the error message, or null when the write is allowed. Odoo raises UserError;
 * the caller decides how to fail.
 */
export function checkDisplayTypeChange(input: DisplayTypeChangeInput): string | null {
  // Odoo's display_type is a Selection whose empty value is False; the JS null
  // is the same value, so both normalize to null before the comparison.
  const next = input.newDisplayType || null;
  return input.currentDisplayTypes.some((current) => (current || null) !== next)
    ? DISPLAY_TYPE_CHANGE_ERROR
    : null;
}

export type TaxSetCommand = readonly [6, 0, readonly OpaqueId[]];
export type IdSetCommand = readonly [6, 0, readonly bigint[]];
export type CreateCommand = readonly [0, 0, Readonly<Record<string, unknown>>];

export interface OrderLineValuesInput {
  readonly collapseComposition: boolean;
  readonly collapsePrices: boolean;
  readonly displayType: string | false | null;
  readonly isOptional: boolean;
  readonly productUomQty: number;
  readonly productUomId: bigint | null;
  readonly sequence: number;
  readonly sectionQty: number | null;
  readonly sectionUomId: bigint | null;
  readonly name: string | null;
  readonly productId: bigint | null;
  /** Productless branch: tax ids after _filter_taxes_by_company. */
  readonly taxIds: readonly OpaqueId[];
  readonly fiscalPosition?: Pick<FiscalPositionInput, 'id' | 'taxMap'> | null;
  readonly mappedTaxes?: readonly MappedTaxInput[];
  readonly discount: number;
  /** Template currency unit price. */
  readonly priceUnit: number;
  /** Template currency to order currency conversion; identity when absent. */
  readonly convertPrice?: ((price: number) => number) | null;
  /** Product branch: product_no_variant_attribute_value_ids. */
  readonly noVariantAttributeValueIds: readonly bigint[];
  readonly customAttributeValues: readonly {
    readonly ptavId: bigint | null;
    readonly customValue: string;
  }[];
}

export interface PreparedOrderLineValues {
  readonly collapse_composition: boolean;
  readonly collapse_prices: boolean;
  readonly display_type: string | false | null;
  readonly is_optional: boolean;
  readonly product_uom_qty: number;
  readonly product_uom_id: bigint | null;
  readonly sequence: number;
  readonly section_qty: number | null;
  readonly section_uom_id: bigint | null;
  readonly name?: string;
  readonly tax_ids?: readonly TaxSetCommand[];
  readonly discount?: number;
  readonly price_unit?: number;
  readonly product_id?: bigint;
  readonly product_no_variant_attribute_value_ids?: readonly IdSetCommand[];
  readonly product_custom_attribute_value_ids?: readonly CreateCommand[];
}

/**
 * _prepare_order_line_values: the line fields shared by both branches, then
 * for a productless line its mapped taxes, discount and converted price, or
 * for a product line the product, no-variant values and custom values. The
 * currency conversion is the caller's (pkg-currency could provide it).
 */
export function prepareOrderLineValues(input: OrderLineValuesInput): PreparedOrderLineValues {
  const base = {
    collapse_composition: input.collapseComposition,
    collapse_prices: input.collapsePrices,
    display_type: input.displayType,
    is_optional: input.isOptional,
    product_uom_qty: input.productUomQty,
    product_uom_id: input.productUomId,
    sequence: input.sequence,
    section_qty: input.sectionQty,
    section_uom_id: input.sectionUomId,
  };
  // Odoo `if self.name:` skips an empty string too.
  const named = input.name ? { ...base, name: input.name } : base;
  if (input.productId === null) {
    const taxIds = mapTax(
      input.fiscalPosition ?? null,
      input.taxIds.map((id) => ({
        id,
        fiscalPositionIds: input.mappedTaxes?.find((tax) => tax.id === id)?.fiscalPositionIds ?? [],
      })),
    );
    return {
      ...named,
      tax_ids: [[6, 0, taxIds]],
      discount: input.discount,
      price_unit: (input.convertPrice ?? ((price: number) => price))(input.priceUnit),
    };
  }
  return {
    ...named,
    product_id: input.productId,
    product_no_variant_attribute_value_ids: [[6, 0, [...input.noVariantAttributeValueIds]]],
    product_custom_attribute_value_ids: input.customAttributeValues.map((value): CreateCommand => [
      0,
      0,
      {
        custom_product_template_attribute_value_id: value.ptavId,
        custom_value: value.customValue,
      },
    ]),
  };
}

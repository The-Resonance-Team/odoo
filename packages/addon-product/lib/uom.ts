// Pure port of Odoo 20 product unit-of-measure selection.
// Sources:
//   odoo-old/addons/product/models/product_template.py:1862-1884
//   odoo-old/addons/product/models/product_product.py:1451-1464
//
// Odoo 20 has no uom.category: the category model was removed from uom
// (odoo-old/addons/uom/models/uom_uom.py has no category field or constraint;
// see docs/diff/currency-uom.md). A product therefore has no category to
// share with a second purchase unit; only uom_id plus the optional packaging
// uom_ids remain.

export interface ProductUomFields {
  /** Main unit of measure (product.template.uom_id). */
  readonly uomId: bigint;
  /** Additional packagings (product.template.uom_ids). */
  readonly uomIds?: readonly bigint[];
}

// Odoo recordset union keeps order and removes duplicates.
function unionIds(...sets: ReadonlyArray<readonly bigint[]>): bigint[] {
  const result: bigint[] = [];
  for (const ids of sets) {
    for (const id of ids) {
      if (!result.includes(id)) result.push(id);
    }
  }
  return result;
}

/**
 * _get_main_uom: the unit configured on the product.
 * Source: product_template.py:1876-1884, product_product.py:1463-1464.
 */
export function getMainUom(product: Pick<ProductUomFields, 'uomId'>): bigint {
  return product.uomId;
}

/**
 * _get_available_uoms: with the multi-UoM feature disabled only the main unit
 * matters, otherwise the main unit plus every packaging.
 * Source: product_template.py:1867-1874.
 */
export function getAvailableUoms(product: ProductUomFields, multiUomEnabled: boolean): bigint[] {
  if (!multiUomEnabled) return [product.uomId];
  return unionIds([product.uomId], product.uomIds ?? []);
}

/**
 * _has_multiple_uoms: combo products always answer false.
 * Source: product_template.py:1862-1865, product_product.py:1451-1454.
 */
export function hasMultipleUoms(
  product: ProductUomFields & { readonly type: string },
  multiUomEnabled: boolean,
): boolean {
  if (product.type === 'combo') return false;
  return getAvailableUoms(product, multiUomEnabled).length > 1;
}

/**
 * product.product._get_available_uoms: the template units plus the variant's
 * extra packagings when the multi-UoM feature is enabled.
 * Source: product_product.py:1456-1461.
 */
export function getVariantAvailableUoms(
  template: ProductUomFields,
  extraUomIds: readonly bigint[],
  multiUomEnabled: boolean,
): bigint[] {
  const templateUoms = getAvailableUoms(template, multiUomEnabled);
  if (!multiUomEnabled) return templateUoms;
  return unionIds(templateUoms, extraUomIds);
}

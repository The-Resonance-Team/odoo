// Pure port of Odoo 20 mrp_repair.repair.order catalog extra context.
// Source: odoo-old/addons/mrp_repair/models/repair.py (pinned 67611077d3ee):
//   _get_action_add_from_catalog_extra_context :48-56
// The BoM search (_bom_find) stays in the caller; only the product-id list
// and the search_default_bom_parts flag are pure.

export interface CatalogExtraContext {
  readonly catalog_bom_product_ids: readonly bigint[];
  readonly search_default_bom_parts: boolean;
}

/**
 * `_get_action_add_from_catalog_extra_context` (:48-56): the BoM's component
 * product ids feed the catalog, and search_default_bom_parts is set only when
 * there are components and the child field is move_ids.
 */
export function getActionAddFromCatalogExtraContext(input: {
  readonly bomLineProductIds: readonly bigint[];
  readonly childField: string | null;
}): CatalogExtraContext {
  const productIds = [...input.bomLineProductIds];
  return {
    catalog_bom_product_ids: productIds,
    search_default_bom_parts: productIds.length > 0 && input.childField === 'move_ids',
  };
}

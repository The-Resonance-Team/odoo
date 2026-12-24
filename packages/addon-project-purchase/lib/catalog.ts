// Pure ports of Odoo 20 project_purchase product catalog bridges.
// Source: odoo-old/addons/project_purchase (pinned 67611077d3ee)
//   controllers/catalog.py:10-14
//     product_catalog_update_order_line_info
//   static/src/product_catalog/kanban_record.js:6-11
//     _getUpdateQuantityAndGetPriceParams
// The HTTP request and the JavaScript patch stay in the caller: the context
// update and the parameter merge are pure.

/**
 * `product_catalog_update_order_line_info` (:11-14): the context update of a
 * catalog call, `{project_id}` only when the parameter is truthy (Odoo's
 * `request.update_context(project_id=project_id)`). The request and the
 * super() call are the caller's.
 */
export function computeCatalogContextUpdate(
  projectId: bigint | null | undefined,
): Readonly<Record<string, bigint>> {
  return projectId ? { project_id: projectId } : {};
}

/**
 * `_getUpdateQuantityAndGetPriceParams` (:6-11): the super parameters with
 * `project_id` from the record context. Like the JS object spread, the key is
 * always present, `undefined` when the context has no project.
 */
export function buildCatalogUpdateParams(
  baseParams: Readonly<Record<string, unknown>>,
  context: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  return { ...baseParams, project_id: context.project_id };
}

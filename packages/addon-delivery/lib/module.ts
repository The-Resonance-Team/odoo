// Pure ports of the delivery extensions of ir.module.module, ir.http and
// product.category.
// Source: odoo-old/addons/delivery/ (pinned 67611077d3ee):
//   models/ir_module_module.py action_view_delivery_methods :10-22
//   models/ir_http.py _get_translation_frontend_modules_name :9-12
//   models/product_category.py _unlink_except_delivery_category :10-20
// The action read, the ref lookup and the unlink stay in the caller.

/**
 * action_view_delivery_methods (ir_module_module.py:10-22): a delivery_*
 * module opens the carrier action filtered on its provider type; any other
 * module returns False.
 */
export function planActionViewDeliveryMethods(moduleName: string): {
  readonly context: { readonly search_default_delivery_type: string };
} | null {
  if (!moduleName.startsWith('delivery_')) return null;
  return { context: { search_default_delivery_type: moduleName.slice('delivery_'.length) } };
}

/** _get_translation_frontend_modules_name (ir_http.py:9-12): the delivery module joins the list. */
export function getTranslationFrontendModulesName(modules: readonly string[]): readonly string[] {
  return [...modules, 'delivery'];
}

/**
 * _unlink_except_delivery_category (product_category.py:10-20): the category
 * holding the delivery products cannot be deleted. Odoo raises UserError; this
 * throws the same English message. `deliveryCategoryId` is the xmlid ref when
 * it exists (raise_if_not_found=False).
 */
export function checkDeliveryCategoryUnlink(input: {
  readonly deliveryCategoryId?: bigint | null;
  readonly categoryIds: readonly bigint[];
}): void {
  if (input.deliveryCategoryId != null && input.categoryIds.includes(input.deliveryCategoryId)) {
    throw new Error(
      'You cannot delete this product category as it is used on the products linked to delivery methods.',
    );
  }
}

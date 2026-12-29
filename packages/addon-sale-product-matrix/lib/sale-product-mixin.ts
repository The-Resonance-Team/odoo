// Pure port of the Odoo 20 `sale_product_matrix` JavaScript mixin
// (`static/src/js/sale_product_mixin.js`): the configurator choice and the extra
// field dependency both matrix widgets need. The matrix configurator service,
// component patches and assets stay with the caller.
//
// Source: odoo-old/addons/sale_product_matrix/static/src/js/sale_product_mixin.js:22-46

import type { ProductAddMode } from './product-add-mode';

/** The `{ name, type }` entry appended to both widgets' fieldDependencies (`:34-46`). */
export const PRODUCT_ADD_MODE_FIELD_DEPENDENCY = {
  name: 'product_add_mode',
  type: 'selection',
} as const;

/** Which configurator `_openProductConfigurator` opens (`:22-28`). */
export type ProductConfiguratorKind = 'grid' | 'configurator';

/**
 * `_openProductConfigurator` (`:22-28`): editing a product whose
 * `product_add_mode` is `'matrix'` opens the grid configurator; every other
 * case falls through to the product configurator.
 */
export function selectProductConfigurator(
  edit: boolean,
  productAddMode: ProductAddMode | null | undefined,
): ProductConfiguratorKind {
  return edit && productAddMode === 'matrix' ? 'grid' : 'configurator';
}

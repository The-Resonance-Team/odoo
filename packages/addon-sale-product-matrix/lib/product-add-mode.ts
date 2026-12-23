// Pure port of the Odoo 20 `sale_product_matrix` product template extension
// (`models/product_template.py`): the `product_add_mode` selection and the
// `mode` decision of `get_single_product_variant`. The ORM field, the recordset
// and the rest of the returned dict stay with the caller.
//
// Source: odoo-old/addons/sale_product_matrix/models/product_template.py:9-23

/** `product_add_mode` values (`:10`). */
export type ProductAddMode = 'configurator' | 'matrix';

/** The `product_add_mode` selection (`:10`), in source order. */
export const PRODUCT_ADD_MODE_SELECTION: readonly (readonly [ProductAddMode, string])[] = [
  ['configurator', 'Configurator'],
  ['matrix', 'Matrix'],
];

/** The `product_add_mode` field string (`:11`). */
export const PRODUCT_ADD_MODE_FIELD_STRING = 'Variant Selection';

/** The `product_add_mode` default (`:12`). */
export const PRODUCT_ADD_MODE_DEFAULT: ProductAddMode = 'configurator';

/** The `product_add_mode` help text (`:13-14`). */
export const PRODUCT_ADD_MODE_HELP =
  'Configurator: choose attribute values to add the matching product variant to the order.\n' +
  'Matrix: add several variants at once from the grid of attribute values';

/**
 * `get_single_product_variant` (`:17-23`): the `mode` key is the template's
 * `product_add_mode` only when it has configurable attributes, else
 * `'configurator'`. The rest of the dict is the caller's.
 */
export function computeSingleProductVariantMode(input: {
  readonly hasConfigurableAttributes: boolean;
  readonly productAddMode: ProductAddMode;
}): ProductAddMode {
  return input.hasConfigurableAttributes ? input.productAddMode : 'configurator';
}

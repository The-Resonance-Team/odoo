// Field list and defaults of the purchase.order / purchase.order.line
// extensions (purchase.py:21-23,160-162). The ORM definitions are storage;
// these specs record the names, related paths, domains and defaults for the
// caller.

export type PurchaseMatrixFieldType = 'many2one' | 'boolean' | 'char' | 'many2many';

export interface PurchaseMatrixFieldSpec {
  readonly name: string;
  readonly type: PurchaseMatrixFieldType;
  readonly stored: boolean;
  readonly related?: string;
  /** An explicit readonly argument; related fields are read-only by default. */
  readonly readonly?: true;
  readonly defaultValue?: boolean;
  readonly domain?: readonly (readonly [string, string, unknown])[];
}

/** purchase.order fields (:21-23); all are non-stored technical fields. */
export const PURCHASE_ORDER_MATRIX_FIELDS: readonly PurchaseMatrixFieldSpec[] = [
  { name: 'grid_product_tmpl_id', type: 'many2one', stored: false },
  { name: 'grid_update', type: 'boolean', stored: false, defaultValue: false },
  { name: 'grid', type: 'char', stored: false },
];

/** purchase.order.line fields (:160-162); related fields are non-stored by default. */
export const PURCHASE_ORDER_LINE_MATRIX_FIELDS: readonly PurchaseMatrixFieldSpec[] = [
  {
    name: 'product_template_id',
    type: 'many2one',
    stored: false,
    related: 'product_id.product_tmpl_id',
    domain: [['purchase_ok', '=', true]],
  },
  {
    name: 'is_configurable_product',
    type: 'boolean',
    stored: false,
    related: 'product_template_id.has_configurable_attributes',
  },
  {
    name: 'product_template_attribute_value_ids',
    type: 'many2many',
    stored: false,
    related: 'product_id.product_template_attribute_value_ids',
    readonly: true,
  },
];

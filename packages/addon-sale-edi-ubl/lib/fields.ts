// Field and constraint specifications of Odoo 20 sale_edi_ubl, as data.
// Source: odoo-old/addons/sale_edi_ubl/models/
//   customer_product_reference.py:10-26 (fields and _product_partner_unique)
//   sale_order_line.py:9 (edi_customer_product_ref)
//
// Storage stays with the database layer (packages/pkg-db has the
// customer_product_reference model and the sale_order_line sidecar); this
// package only names the pure field metadata.

/** One Odoo field declaration, reduced to the values that change behavior. */
export interface FieldSpec {
  readonly name: string;
  readonly type: 'char' | 'many2one';
  /** Comodel name for a relational field. */
  readonly relation?: string;
  readonly required?: boolean;
  readonly index?: boolean;
  /** ondelete of a many2one. */
  readonly ondelete?: 'cascade';
}

/** customer.product.reference fields (customer_product_reference.py:10-21). */
export const CUSTOMER_PRODUCT_REFERENCE_FIELDS: readonly FieldSpec[] = [
  {
    name: 'product_id',
    type: 'many2one',
    relation: 'product.product',
    required: true,
    index: true,
    ondelete: 'cascade',
  },
  {
    name: 'partner_id',
    type: 'many2one',
    relation: 'res.partner',
    required: true,
    ondelete: 'cascade',
  },
  { name: 'customer_product_reference', type: 'char', required: true },
];

/** _product_partner_unique (customer_product_reference.py:23-26). */
export const CUSTOMER_PRODUCT_REFERENCE_UNIQUE_CONSTRAINT = {
  attribute: '_product_partner_unique',
  definition: 'unique (product_id, partner_id)',
  message: 'The customer reference with the same product and partner already exists!',
} as const;

export const CUSTOMER_PRODUCT_REFERENCE_UNIQUE_ERROR =
  CUSTOMER_PRODUCT_REFERENCE_UNIQUE_CONSTRAINT.message;

/** sale.order.line.edi_customer_product_ref (sale_order_line.py:9). */
export const SALE_ORDER_LINE_EDI_FIELDS: readonly FieldSpec[] = [
  { name: 'edi_customer_product_ref', type: 'char' },
];

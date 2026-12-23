import type { FieldType } from './types';

/**
 * The fields the certification hash covers (models/pos.py:42-44).
 *
 * `ORDER_FIELDS_BEFORE_17_4` is kept for orders created by an older Odoo
 * (no `pos_version`), `ORDER_FIELDS_FROM_17_4` replaces `partner_id` with
 * `pos_version` for newer ones.
 */
export const ORDER_FIELDS_BEFORE_17_4 = [
  'date_order',
  'user_id',
  'lines',
  'payment_ids',
  'pricelist_id',
  'session_id',
  'pos_reference',
  'sale_journal',
  'fiscal_position_id',
  'partner_id',
] as const;

/** models/pos.py:43 */
export const ORDER_FIELDS_FROM_17_4 = [
  'date_order',
  'user_id',
  'lines',
  'payment_ids',
  'pricelist_id',
  'session_id',
  'pos_reference',
  'sale_journal',
  'fiscal_position_id',
  'pos_version',
] as const;

/** models/pos.py:44 */
export const LINE_FIELDS = [
  'notice',
  'product_id',
  'qty',
  'price_unit',
  'discount',
  'tax_ids',
  'tax_ids_after_fiscal_position',
] as const;

export type OrderField =
  | (typeof ORDER_FIELDS_BEFORE_17_4)[number]
  | (typeof ORDER_FIELDS_FROM_17_4)[number];
export type LineField = (typeof LINE_FIELDS)[number];

export interface HashFieldDefinition {
  readonly type: FieldType;
  /** `comodel_name` for relational fields, absent otherwise. */
  readonly comodel?: string;
}

/**
 * The ORM field definitions of the hashed order fields, from
 * `pos.order` in point_of_sale. They decide which values are relational and
 * which comodel's sorted ids they use.
 */
export const ORDER_FIELD_DEFINITIONS: Readonly<Record<OrderField, HashFieldDefinition>> = {
  date_order: { type: 'datetime' },
  user_id: { type: 'many2one', comodel: 'res.users' },
  lines: { type: 'one2many', comodel: 'pos.order.line' },
  payment_ids: { type: 'one2many', comodel: 'pos.payment' },
  pricelist_id: { type: 'many2one', comodel: 'product.pricelist' },
  session_id: { type: 'many2one', comodel: 'pos.session' },
  pos_reference: { type: 'char' },
  sale_journal: { type: 'many2one', comodel: 'account.journal' },
  fiscal_position_id: { type: 'many2one', comodel: 'account.fiscal.position' },
  partner_id: { type: 'many2one', comodel: 'res.partner' },
  pos_version: { type: 'char' },
};

/** The ORM field definitions of `pos.order.line` for `LINE_FIELDS`. */
export const LINE_FIELD_DEFINITIONS: Readonly<Record<LineField, HashFieldDefinition>> = {
  notice: { type: 'char' },
  product_id: { type: 'many2one', comodel: 'product.product' },
  qty: { type: 'float' },
  price_unit: { type: 'float' },
  discount: { type: 'float' },
  tax_ids: { type: 'many2many', comodel: 'account.tax' },
  tax_ids_after_fiscal_position: { type: 'many2many', comodel: 'account.tax' },
};

/**
 * The order fields hashed for a given `pos_version` (models/pos.py:161-164):
 * a truthy version selects the 17.4+ list, an unset one the legacy list.
 */
export function orderFieldsFor(
  posVersion: string | false | null | undefined,
): readonly OrderField[] {
  return posVersion ? ORDER_FIELDS_FROM_17_4 : ORDER_FIELDS_BEFORE_17_4;
}

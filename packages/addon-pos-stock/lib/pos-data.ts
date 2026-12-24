// POS data-loading lists and domains from pos_stock. These are the field and
// model lists the addon adds to the PoS data service; reading them from the
// records is the caller's job.

export const POS_PACK_OPERATION_LOT_MODEL = 'pos.pack.operation.lot';

export const POS_ORDER_LINE_EXTRA_FIELDS = ['pack_lot_ids'] as const;
export const POS_SESSION_EXTRA_MODELS = [
  'stock.picking.type',
  POS_PACK_OPERATION_LOT_MODEL,
  'product.removal',
] as const;
export const POS_SESSION_EXTRA_FIELDS = ['update_stock_at_closing'] as const;
export const POS_PACK_OPERATION_LOT_FIELDS = [
  'lot_name',
  'pos_order_line_id',
  'write_date',
] as const;
export const POS_PACK_OPERATION_LOT_DEPENDENCIES = ['pos.order.line'] as const;
export const POS_PICKING_TYPE_FIELDS = [
  'id',
  'use_create_lots',
  'use_existing_lots',
  'has_stock_reports_to_print',
] as const;
export const PRODUCT_REMOVAL_FIELDS = ['method'] as const;
export const PRODUCT_CATEGORY_EXTRA_FIELDS = ['removal_strategy_id'] as const;
export const PRODUCT_TEMPLATE_EXTRA_FIELDS = ['tracking'] as const;

/** `pos.pack.operation.lot._load_pos_data_domain`: lots of the loaded lines. */
export function posPackOperationLotDomain(
  orderLineIds: readonly number[],
): Array<[string, string, number[]]> {
  return [['pos_order_line_id', 'in', [...orderLineIds]]];
}

/** `stock.picking.type._load_pos_data_domain`: only the config's operation type. */
export function posPickingTypeLoadDomain(pickingTypeId: number): Array<[string, string, number]> {
  return [['id', '=', pickingTypeId]];
}

/** Odoo's `_load_pos_data_fields` extensions append to the base field list. */
export function appendFields(base: readonly string[], extra: readonly string[]): string[] {
  return [...base, ...extra];
}

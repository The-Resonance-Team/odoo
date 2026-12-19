// Pure ports of the pos_sale data-loading hooks
// (odoo-old/addons/pos_sale/models/*.py, pinned 67611077d3ee). The loaders,
// reads and ORM records stay in the caller; these functions return the
// domains, field lists, model lists and the assembled read dictionary.

import { sameId } from './types';

import type { Id } from './types';

/** An Odoo domain leaf. */
export type PosLoadDomainLeaf = readonly [field: string, operator: string, value: unknown];
export type PosLoadDomain = readonly PosLoadDomainLeaf[];

/** `sale.order._load_pos_data_domain` (sale_order.py:15-17). */
export function saleOrderPosLoadDomain(): PosLoadDomain {
  return [['pos_order_line_ids.order_id.state', '=', 'draft']];
}

/** `sale.order._load_pos_data_fields` (sale_order.py:19-22). */
export const SALE_ORDER_POS_LOAD_FIELDS = [
  'name',
  'state',
  'user_id',
  'order_line',
  'partner_id',
  'pricelist_id',
  'fiscal_position_id',
  'amount_total',
  'amount_untaxed',
  'amount_unpaid',
  'partner_shipping_id',
  'partner_invoice_id',
  'date_order',
  'write_date',
  'amount_paid',
] as const;

export function saleOrderPosLoadFields(): string[] {
  return [...SALE_ORDER_POS_LOAD_FIELDS];
}

/** `sale.order.line._load_pos_data_domain` (sale_order.py:127-129). */
export function saleOrderLinePosLoadDomain(saleOrderIds: readonly Id[]): PosLoadDomain {
  return [['order_id', 'in', [...saleOrderIds]]];
}

/** `sale.order.line._load_pos_data_dependencies` (sale_order.py:131-133). */
export function saleOrderLinePosLoadDependencies(): string[] {
  return ['sale.order'];
}

/** `sale.order.line._load_pos_data_fields` (sale_order.py:135-140). */
export const SALE_ORDER_LINE_POS_LOAD_FIELDS = [
  'discount',
  'display_name',
  'price_total',
  'price_unit',
  'product_id',
  'product_uom_qty',
  'qty_delivered',
  'qty_invoiced',
  'qty_to_invoice',
  'display_type',
  'name',
  'tax_ids',
  'is_downpayment',
  'extra_tax_data',
  'write_date',
  'product_custom_attribute_value_ids',
  'order_id',
  'product_no_variant_attribute_value_ids',
] as const;

export function saleOrderLinePosLoadFields(): string[] {
  return [...SALE_ORDER_LINE_POS_LOAD_FIELDS];
}

/** `product.template._load_pos_data_fields` (product_template.py:7-11). */
export function productTemplatePosLoadFields(base: readonly string[]): string[] {
  return [...base, 'invoice_policy', 'type', 'sale_line_warn_msg'];
}

/** `res.partner._load_pos_data_fields` (res_partner.py:7-10). */
export function partnerPosLoadFields(base: readonly string[]): string[] {
  return [...base, 'sale_warn_msg'];
}

/** `pos.session._load_pos_data_models` (pos_session.py:12-17). */
export function posSessionLoadModels(base: readonly string[]): string[] {
  return [...base, 'sale.order', 'sale.order.line'];
}

/** The prepared reads `load_sale_order_from_pos` assembles (sale_order.py:24-44). */
export interface SaleOrderPosLoadDataInput {
  readonly saleOrders: readonly unknown[];
  readonly saleOrderLines: readonly unknown[];
  readonly fiscalPositions: readonly unknown[];
  readonly partners: readonly unknown[];
  /** The product template load result, spread last like Odoo's `**product_tmpls`. */
  readonly productData: Readonly<Record<string, unknown>>;
}

export type SaleOrderPosLoadData = {
  readonly 'sale.order': readonly unknown[];
  readonly 'sale.order.line': readonly unknown[];
  readonly 'account.fiscal.position': readonly unknown[];
  readonly 'res.partner': readonly unknown[];
} & Readonly<Record<string, unknown>>;

/**
 * `load_sale_order_from_pos` (sale_order.py:24-44): the dictionary keyed by
 * model name. Each read is the caller's; the explicit keys precede the
 * product template data, which can override them like the Odoo spread.
 */
export function assembleSaleOrderPosLoadData(
  input: SaleOrderPosLoadDataInput,
): SaleOrderPosLoadData {
  return {
    'sale.order': [...input.saleOrders],
    'sale.order.line': [...input.saleOrderLines],
    'account.fiscal.position': [...input.fiscalPositions],
    'res.partner': [...input.partners],
    ...input.productData,
  } as SaleOrderPosLoadData;
}

/**
 * The frontend data-service condition for a sale order
 * (static/src/app/models/data_service_options.js:5-27): a loaded sale order stays
 * only while a POS line points at it.
 */
export function keepPosSaleOrder(recordId: Id, posLineSaleOrderIds: readonly Id[]): boolean {
  return posLineSaleOrderIds.some((id) => sameId(id, recordId));
}

/** The same condition for a sale order line. */
export function keepPosSaleOrderLine(
  recordId: Id,
  posLineSaleOrderLineIds: readonly Id[],
): boolean {
  return posLineSaleOrderLineIds.some((id) => sameId(id, recordId));
}

/** `getRecordsBasedOnLines`: the distinct origin ids of the POS lines, in order. */
export function posLineRecordIds(ids: readonly (Id | null | undefined)[]): Id[] {
  return [...new Set(ids.filter((id): id is Id => id != null))];
}

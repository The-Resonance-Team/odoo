// Pure ports of the pos_sale extensions on pos.order
// (odoo-old/addons/pos_sale/models/pos_order.py:8-120, 121-170, pinned
// 67611077d3ee). The ORM super calls, writes and invoice creation stay in the
// caller.

import { convertUnrounded } from '@odoo/pkg-currency';

import { sameId, unique } from './types';

import type { RateRow } from '@odoo/pkg-currency';
import type { Id, MaybeId } from './types';

/**
 * `_compute_currency_rate` (:25-29): res.currency._get_conversion_rate from
 * the company currency to the order currency on the order day (today when the
 * order has no date). That rate is `1 / (from.rate / to.rate)`, exactly the
 * unrounded conversion of 1 in @odoo/pkg-currency; the rate rows, root company
 * and ISO day are the caller's.
 */
export function computeCurrencyRate(input: {
  readonly fromCurrency: bigint;
  readonly toCurrency: bigint;
  readonly rows: readonly RateRow[];
  readonly rootCompany: bigint;
  readonly day: string;
}): number {
  return convertUnrounded(
    1,
    input.fromCurrency,
    input.toCurrency,
    input.rows,
    input.rootCompany,
    input.day,
  );
}

/**
 * `_complete_values_from_session` (:19-23) and `write` (:165-169): an empty
 * crm_team_id falls back to the session's (or its config's) team. Odoo's
 * truthiness keeps a zero id falling back.
 */
export function resolveCrmTeamId(provided: MaybeId | undefined, fallback: MaybeId): MaybeId {
  return provided ? provided : fallback;
}

/**
 * `_count_sale_order` (:15-17): `len(lines.mapped('sale_order_origin_id'))`,
 * a recordset `mapped` so each sale order counts once.
 */
export function countLinkedSaleOrders(saleOrderIds: readonly Id[]): number {
  return unique(saleOrderIds).length;
}

/** The `ir.actions.act_window` dict `action_view_sale_order` returns (:121-130). */
export interface SaleOrderWindowAction {
  readonly type: 'ir.actions.act_window';
  readonly name: string;
  readonly res_model: 'sale.order';
  readonly view_mode: string;
  readonly domain: readonly (readonly ['id', 'in', readonly Id[]])[];
}

export function actionViewSaleOrder(linkedOrderIds: readonly Id[]): SaleOrderWindowAction {
  return {
    type: 'ir.actions.act_window',
    name: 'Linked Sale Orders',
    res_model: 'sale.order',
    view_mode: 'list,form',
    domain: [['id', 'in', [...linkedOrderIds]]],
  };
}

/** One sale order as `_prepare_invoice_vals` (:31-62) reads it. */
export interface InvoiceValsSaleOrder {
  readonly partnerId: MaybeId;
  readonly partnerInvoiceId: MaybeId;
  readonly partnerShippingId: MaybeId;
  readonly paymentTermId: MaybeId;
  readonly paymentTermEarlyDiscount: boolean;
  readonly clientOrderRef?: string | null;
  readonly name?: string | null;
}

/** One POS order as the origin loop reads it. */
export interface InvoiceValsPosOrder {
  readonly posReference?: string | null;
  readonly name?: string | null;
  /** `lines.sale_order_origin_id.mapped('name')`, already deduplicated. */
  readonly saleOrderNames: readonly string[];
}

export interface PrepareInvoiceValsInput {
  /** The super `_prepare_invoice_vals` dictionary. */
  readonly base: Readonly<Record<string, unknown>>;
  /** `self.crm_team_id.id` (already resolved). */
  readonly crmTeamId: MaybeId;
  /** `self.lines.mapped('sale_order_origin_id')`, in line order and deduplicated. */
  readonly saleOrders: readonly InvoiceValsSaleOrder[];
  /** `self.partner_id.address_get(['delivery'])['delivery']`. */
  readonly deliveryAddressId: MaybeId;
  readonly orders: readonly InvoiceValsPosOrder[];
}

/**
 * `_prepare_invoice_vals` (:31-62): the invoice inherits the sales team, the
 * first linked sale order's shipping address (or the POS partner's delivery
 * address when invoice and shipping are the same), its payment term unless it
 * has an early discount, its invoice partner, its references as `ref` (only
 * without a reversed entry) and the origins of every POS order (sale order
 * names, else POS reference, else order name), joined in insertion order.
 * Odoo's empty many2one `False` is null; the join is truncated to 2000 chars.
 */
export function prepareInvoiceVals(input: PrepareInvoiceValsInput): Record<string, unknown> {
  const vals: Record<string, unknown> = { ...input.base, team_id: input.crmTeamId };
  const first = input.saleOrders[0];
  if (!first) return vals;

  vals.partner_shipping_id = sameId(first.partnerInvoiceId, first.partnerShippingId)
    ? input.deliveryAddressId
    : first.partnerShippingId;
  vals.invoice_payment_term_id =
    first.paymentTermId && !first.paymentTermEarlyDiscount ? first.paymentTermId : null;
  if (!sameId(first.partnerInvoiceId, first.partnerId)) {
    vals.partner_id = first.partnerInvoiceId;
  }
  if (!vals.reversed_entry_id) {
    const refs = unique(
      input.saleOrders
        .map((saleOrder) => saleOrder.clientOrderRef || saleOrder.name)
        .filter((ref): ref is string => Boolean(ref)),
    );
    vals.ref = refs.join(', ').slice(0, 2000);
  }

  const origins: string[] = [];
  for (const order of input.orders) {
    if (order.saleOrderNames.length > 0) origins.push(...order.saleOrderNames);
    else if (order.posReference) origins.push(order.posReference);
    else if (order.name) origins.push(order.name);
  }
  if (origins.length > 0) vals.invoice_origin = unique(origins).join(', ');
  return vals;
}

/**
 * `action_pos_order_paid` (:64-70): an online payment method confirms the
 * linked sale orders still in draft or sent. Returns the ids to confirm, in
 * order and deduplicated; any other payment method confirms nothing.
 */
export function saleOrdersToConfirmOnPaid(input: {
  readonly paymentMethodTypes: readonly string[];
  readonly saleOrders: readonly { readonly id: Id; readonly state: string }[];
}): Id[] {
  if (!input.paymentMethodTypes.includes('online')) return [];
  return unique(
    input.saleOrders
      .filter((saleOrder) => ['draft', 'sent'].includes(saleOrder.state))
      .map((saleOrder) => saleOrder.id),
  );
}

/** The sale order of a linked sale order line, for the sync confirmation union. */
export interface SaleLineOrderRef {
  readonly saleOrderId: MaybeId;
}

/**
 * `sync_from_ui` (:108-117) confirmation selection: the sale orders of the
 * POS lines' `sale_order_line_id` are unioned with the down payment groups,
 * then draft/sent orders are confirmed unless the POS order is still draft.
 * The groups are `groupDownpaymentLines`'s output.
 */
export function selectSaleOrdersToConfirm(input: {
  readonly posOrderState: string;
  readonly saleLineOrders: readonly SaleLineOrderRef[];
  readonly groupedSaleOrderIds: readonly MaybeId[];
  readonly saleOrderStates: ReadonlyMap<Id, string>;
}): Id[] {
  if (input.posOrderState === 'draft') return [];
  const ids = unique([
    ...input.groupedSaleOrderIds.filter((id): id is Id => id != null),
    ...input.saleLineOrders.map((ref) => ref.saleOrderId).filter((id): id is Id => id != null),
  ]);
  return ids.filter((id) => ['draft', 'sent'].includes(input.saleOrderStates.get(id) ?? ''));
}

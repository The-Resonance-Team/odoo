// Pure ports of the POS branch of event.sale.report.
// Source: odoo-old/addons/pos_event_sale/report/event_sale_report.py (pinned
// 67611077d3ee): _query :10-24, _where_pos :26-27, _select_pos :29-72,
// _from_pos :74-83. The SQL text, the UNION ALL and _select_additional_fields
// stay with the caller.

/** The report columns `_select_pos` builds, in SELECT order (:32-64). */
export const POS_EVENT_SALE_REPORT_FIELDS = [
  'id',
  'event_registration_id',
  'company_id',
  'event_id',
  'event_slot_id',
  'event_ticket_id',
  'event_registration_create_date',
  'event_registration_name',
  'event_registration_state',
  'active',
  'sale_order_id',
  'sale_order_line_id',
  'sale_status',
  'event_type_id',
  'event_date_begin',
  'event_date_end',
  'event_ticket_price',
  'sale_order_date',
  'invoice_partner_id',
  'sale_order_partner_id',
  'sale_order_state',
  'sale_order_user_id',
  'product_id',
  'sale_price',
  'sale_price_untaxed',
] as const;

export type PosSaleReportField = (typeof POS_EVENT_SALE_REPORT_FIELDS)[number];

/**
 * The tables `_from_pos` reads, in join order (:77-81): the registration is
 * the root; pos_order_line and pos_order come through pos_order_line_id,
 * event_event and event_event_ticket through event_id and event_ticket_id.
 */
export const POS_EVENT_SALE_REPORT_SOURCES = [
  'event_registration',
  'pos_order_line',
  'pos_order',
  'event_event',
  'event_event_ticket',
] as const;

export interface PosSaleReportLine {
  /** `pos_order_line.qty`. */
  readonly qty: number;
  /** `pos_order_line.price_subtotal`. */
  readonly priceSubtotal: number;
  /** `pos_order_line.price_subtotal_incl`. */
  readonly priceSubtotalIncl: number;
}

export interface PosSaleReportPrices {
  /** `sale_price`: the per-unit revenue including taxes. */
  readonly salePrice: number;
  /** `sale_price_untaxed`: the per-unit revenue before taxes. */
  readonly salePriceUntaxed: number;
}

/**
 * `_select_pos` (:55-64): the per-unit sale prices of a POS line. A zero
 * quantity yields zero prices instead of a division.
 */
export function computePosSaleReportPrices(line: PosSaleReportLine): PosSaleReportPrices {
  if (line.qty === 0) {
    return { salePrice: 0, salePriceUntaxed: 0 };
  }
  return {
    salePrice: line.priceSubtotalIncl / line.qty,
    salePriceUntaxed: line.priceSubtotal / line.qty,
  };
}

/** `_where_pos` (:26-27): only POS lines carrying an event ticket enter the POS branch. */
export function isPosEventSaleLine(line: { readonly eventTicketId: bigint | null }): boolean {
  return line.eventTicketId !== null;
}

/**
 * `_query` (:10-12): the regular event report keeps only registrations with
 * no POS order line (`... IS NULL`); the POS branch adds the linked ones.
 */
export function isLinkedToPosOrderLine(registration: {
  readonly posOrderLineId: bigint | null;
}): boolean {
  return registration.posOrderLineId !== null;
}

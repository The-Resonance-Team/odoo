// Pure ports of the pos_sale extension on sale.report
// (odoo-old/addons/pos_sale/report/sale_report.py:9-109, pinned 67611077d3ee).
// The SQL query construction, the report table and the ORM stay in the
// caller; the row function computes one grouped POS row's values.

import type { Id, MaybeId } from './types';

/** `_get_done_states` (:12-16): the base states plus the POS order states. */
export function getDoneStates(base: readonly string[]): string[] {
  // Odoo mutates the super list with extend; a copy keeps the input intact.
  return [...base, 'paid', 'invoiced', 'done'];
}

/** The report domain leaf `_pos_order_line_domain` returns (:39-40). */
export type PosReportDomainLeaf = readonly ['sale_order_line_id', '=', false];

export function posOrderLineDomain(): PosReportDomainLeaf {
  return ['sale_order_line_id', '=', false];
}

/**
 * `_case_value_or_one` (sale/report/sale_report.py:206-207): SQL
 * `CASE COALESCE(value, 0) WHEN 0 THEN 1.0 ELSE value END`, so null and zero
 * become one and every other number is kept.
 */
export function caseValueOrOne(value: number | null | undefined): number {
  return value == null || value === 0 ? 1 : value;
}

/** One pos.order.line of a grouped report row. */
export interface PosReportLine {
  readonly id: number;
  readonly qty: number;
  readonly qtyDelivered: number;
  readonly priceUnit: number;
  readonly priceSubtotal: number;
  readonly priceSubtotalIncl: number;
  readonly discount: number;
  readonly productWeight: number;
  readonly productVolume: number;
}

export interface PosReportOrder {
  readonly id: Id;
  readonly name: string;
  readonly dateOrder: Date | string;
  readonly state: string;
  readonly partnerId: MaybeId;
  readonly userId: MaybeId;
  readonly companyId: MaybeId;
  readonly pricelistId: MaybeId;
  readonly crmTeamId: MaybeId;
  /** `account_move`; null when the order has no invoice. */
  readonly accountMoveId: MaybeId;
  /** `currency_rate`, possibly null before its compute. */
  readonly currencyRate: number | null;
}

export interface PosReportProduct {
  readonly id: Id;
  readonly uomId: MaybeId;
  readonly categId: MaybeId;
  readonly productTmplId: MaybeId;
}

export interface PosReportPartner {
  readonly commercialPartnerId: MaybeId;
  readonly countryId: MaybeId;
  readonly industryId: MaybeId;
  readonly stateId: MaybeId;
  readonly zip: string | null;
}

export interface PosReportRowInput {
  readonly lines: readonly PosReportLine[];
  readonly order: PosReportOrder;
  readonly product: PosReportProduct;
  readonly partner: PosReportPartner;
  readonly companyCurrencyId: Id;
  readonly consolidationRate: number;
}

/**
 * `_select_pos_dict` (:42-82) for one grouped row. The rate is
 * `consolidation_rate / _case_value_or_one(order.currency_rate)`. SQL
 * aggregates are computed over the lines: SUM, AVG, COUNT and the signed
 * `SIGN(qty) * SIGN(price_unit) * ABS(subtotal)` price formulas. Odoo's
 * `weight`/`volume` are `SUM(product.weight) * qty` because qty is part of the
 * group by, and `discount` is the grouped column. The row id is `-MIN(id)`
 * and the order reference is `pos.order,<order id>`.
 */
export function computePosReportRow(input: PosReportRowInput): Record<string, unknown> {
  const { lines, order, product, partner } = input;
  const rate = input.consolidationRate / caseValueOrOne(order.currencyRate);
  const sum = (value: (line: PosReportLine) => number): number =>
    lines.reduce((total, line) => total + value(line), 0);
  const hasMove = order.accountMoveId != null;
  const first = lines[0];
  const averagePriceUnit = lines.length === 0 ? 0 : sum((line) => line.priceUnit) / lines.length;
  return {
    id: -Math.min(...lines.map((line) => line.id)),
    product_id: product.id,
    product_uom_id: product.uomId,
    product_uom_qty: sum((line) => line.qty),
    qty_delivered: sum((line) => line.qtyDelivered),
    qty_to_deliver: sum((line) => line.qty - line.qtyDelivered),
    qty_invoiced: hasMove ? sum((line) => line.qty) : 0,
    qty_to_invoice: hasMove ? 0 : sum((line) => line.qty),
    price_unit: averagePriceUnit * rate,
    price_total:
      sum(
        (line) =>
          Math.sign(line.qty) * Math.sign(line.priceUnit) * Math.abs(line.priceSubtotalIncl),
      ) * rate,
    price_subtotal:
      sum(
        (line) => Math.sign(line.qty) * Math.sign(line.priceUnit) * Math.abs(line.priceSubtotal),
      ) * rate,
    amount_to_invoice: (hasMove ? 0 : sum((line) => line.priceSubtotal)) * rate,
    amount_invoiced: (hasMove ? sum((line) => line.priceSubtotal) : 0) * rate,
    untaxed_delivered_amount:
      (hasMove ? sum((line) => line.priceUnit * line.qtyDelivered) : 0) * rate,
    nbr: lines.length,
    name: order.name,
    date: order.dateOrder,
    state: order.state,
    partner_id: order.partnerId,
    user_id: order.userId,
    company_id: order.companyId,
    categ_id: product.categId,
    pricelist_id: order.pricelistId,
    team_id: order.crmTeamId,
    product_tmpl_id: product.productTmplId,
    commercial_partner_id: partner.commercialPartnerId,
    country_id: partner.countryId,
    industry_id: partner.industryId,
    state_id: partner.stateId,
    partner_zip: partner.zip,
    weight: sum((line) => line.productWeight) * (first?.qty ?? 0),
    volume: sum((line) => line.productVolume) * (first?.qty ?? 0),
    discount: first?.discount ?? 0,
    discount_amount: sum((line) => (line.priceUnit * line.discount * line.qty) / 100.0) * rate,
    currency_id: input.companyCurrencyId,
    order_reference: `pos.order,${order.id}`,
  };
}

/**
 * `_get_order_reference` (:104-109): a POS row has a negative id that encodes
 * the pos.order.line (`browse(-id).order_id`); any other row is the super's
 * reference. The caller resolves the POS line and passes its order id.
 */
export function resolveOrderReference(input: {
  readonly reportId: number;
  readonly posLineOrderId?: MaybeId;
  readonly superOrderReference?: unknown;
}): unknown {
  if (input.reportId < 0 && input.posLineOrderId !== undefined) return input.posLineOrderId;
  return input.superOrderReference;
}

/**
 * `_groupby_pos_list` (:84-102): the grouped columns. `consolidation_rate` is
 * appended only when the SQL expression is not the constant `1`; the caller
 * decides that with `consolidationRateIsOne`.
 */
export function posReportGroupByColumns(consolidationRateIsOne: boolean): string[] {
  const groupby = [
    'order_id',
    'order_id.id',
    'product_id',
    'product_id.id',
    'price_unit',
    'discount',
    'qty',
    'product_id.product_tmpl_id',
    'product_id.product_tmpl_id.id',
    'order_id.partner_id',
    'order_id.partner_id.id',
    'product_id.uom_id',
    'product_id.uom_id.id',
  ];
  if (!consolidationRateIsOne) groupby.push('consolidation_rate');
  return groupby;
}

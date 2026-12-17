// _compute_sale_data (odoo-old/addons/sale_crm/models/crm_lead.py:15-27), the
// sale order state domains (:68-75), the opportunity quotation context
// (:77-96), the merge commands (:98-102) and the expected-revenue update
// (:104-111).
//
// The ORM reads are the caller's: the lead's orders, the company currencies,
// the rate rows and the referenced records' ids. Currency conversion is
// pkg-currency's convert and the order amounts are addon-sale's.

import { convert } from '@odoo/pkg-currency';

import type { SaleOrderAmounts } from '@odoo/addon-sale';
import type { RateRow } from '@odoo/pkg-currency';

/** Odoo's selection value, with False modelled as null (false is also accepted). */
export type SaleOrderState = string | false | null;

function stateIn(state: SaleOrderState, states: readonly string[]): boolean {
  return typeof state === 'string' && states.includes(state);
}

/** _get_action_view_sale_quotation_domain (:68-69): draft, sent or cancelled. */
export function isActionViewSaleQuotationState(state: SaleOrderState): boolean {
  return stateIn(state, ['draft', 'sent', 'cancel']);
}

/** _get_lead_quotation_domain (:71-72): draft or sent. */
export function isLeadQuotationState(state: SaleOrderState): boolean {
  return stateIn(state, ['draft', 'sent']);
}

/**
 * _get_lead_sale_order_domain (:74-75): anything but draft, sent or cancelled.
 * _compute_sale_data evaluates it with filtered_domain, whose not-in is
 * "not (state in ...)", so an empty (false/null) state is included. The same
 * domain evaluated in SQL (the action domain) excludes NULL instead.
 */
export function isLeadSaleOrderState(state: SaleOrderState): boolean {
  return !stateIn(state, ['draft', 'sent', 'cancel']);
}

/** A sale order with the fields _compute_sale_data reads. */
export interface LeadSaleOrder extends Pick<SaleOrderAmounts, 'amountTotal'> {
  readonly id: bigint;
  readonly state: SaleOrderState;
  readonly currencyId: bigint;
  readonly companyId: bigint | null;
  /** order.date_order, the conversion date. */
  readonly dateOrder: string;
}

export interface LeadSaleDataInput {
  /** lead.company_currency; null when the lead has no company. */
  readonly leadCompanyCurrencyId: bigint | null;
  /** env.company.currency_id. */
  readonly currentCompanyCurrencyId: bigint;
  /** The company currency rounding, the target of every conversion. */
  readonly companyCurrencyRounding: number;
  readonly orders: readonly LeadSaleOrder[];
  /** res.currency.rate rows, pkg-currency's selectRate input. */
  readonly rateRows: readonly RateRow[];
  /** The rate-lookup company when an order has none. */
  readonly rootCompanyId: bigint;
}

export interface LeadSaleData {
  readonly saleAmountTotal: number;
  readonly quotationCount: number;
  readonly saleOrderCount: number;
}

/**
 * _compute_sale_data: the confirmed orders' total converted to the lead's
 * company currency (or the current company's), plus the quotation and
 * confirmed order counts.
 */
export function computeLeadSaleData(input: LeadSaleDataInput): LeadSaleData {
  const companyCurrencyId = input.leadCompanyCurrencyId ?? input.currentCompanyCurrencyId;
  const saleOrders = input.orders.filter((order) => isLeadSaleOrderState(order.state));
  let saleAmountTotal = 0;
  for (const order of saleOrders) {
    saleAmountTotal += convert(
      order.amountTotal,
      order.currencyId,
      companyCurrencyId,
      input.rateRows,
      order.companyId ?? input.rootCompanyId,
      order.dateOrder,
      input.companyCurrencyRounding,
    );
  }
  return {
    saleAmountTotal,
    quotationCount: input.orders.filter((order) => isLeadQuotationState(order.state)).length,
    saleOrderCount: saleOrders.length,
  };
}

export interface UtmReference {
  /** utm_reference._name. */
  readonly model: string;
  readonly id: bigint;
}

export interface OpportunityQuotationContextInput {
  readonly id: bigint;
  readonly partnerId: bigint | null;
  readonly campaignId: bigint | null;
  readonly mediumId: bigint | null;
  /** lead.name, the default origin. */
  readonly name: string;
  readonly sourceId: bigint | null;
  readonly utmReference: UtmReference | null;
  readonly companyId: bigint | null;
  /** env.company.id. */
  readonly currentCompanyId: bigint;
  readonly tagIds: readonly bigint[];
  readonly teamId: bigint | null;
  readonly userId: bigint | null;
}

/** The context _prepare_opportunity_quotation_context builds, in insertion order. */
export interface OpportunityQuotationContext {
  readonly active_test: true;
  readonly default_opportunity_id: bigint;
  readonly default_partner_id: bigint | null;
  readonly default_campaign_id: bigint | null;
  readonly default_medium_id: bigint | null;
  readonly default_origin: string;
  readonly default_source_id: bigint | null;
  readonly default_utm_reference: string | null;
  readonly default_company_id: bigint;
  readonly default_tag_ids: readonly (readonly [6, 0, readonly bigint[]])[];
  readonly default_team_id?: bigint;
  readonly default_user_id?: bigint;
}

/**
 * _prepare_opportunity_quotation_context (:77-96): the new quotation shares
 * the opportunity's partner, UTM values, company and tags; team and salesman
 * are only set when present. `utm_reference` is encoded as "model,id".
 */
export function computeOpportunityQuotationContext(
  input: OpportunityQuotationContextInput,
): OpportunityQuotationContext {
  return {
    active_test: true,
    default_opportunity_id: input.id,
    default_partner_id: input.partnerId,
    default_campaign_id: input.campaignId,
    default_medium_id: input.mediumId,
    default_origin: input.name,
    default_source_id: input.sourceId,
    default_utm_reference:
      input.utmReference === null ? null : `${input.utmReference.model},${input.utmReference.id}`,
    default_company_id: input.companyId ?? input.currentCompanyId,
    default_tag_ids: [[6, 0, [...input.tagIds]]],
    ...(input.teamId === null ? {} : { default_team_id: input.teamId }),
    ...(input.userId === null ? {} : { default_user_id: input.userId }),
  };
}

export const CRM_QUOTATION_PARTNER_ACTION = 'sale_crm.crm_quotation_partner_action';
export const SALE_ACTION_QUOTATIONS_NEW = 'sale_crm.sale_action_quotations_new';

/** action_sale_quotations_new (:29-33): without a partner, ask for one first. */
export function computeQuotationAction(partnerId: bigint | null): string {
  return partnerId === null ? CRM_QUOTATION_PARTNER_ACTION : SALE_ACTION_QUOTATIONS_NEW;
}

/**
 * action_view_sale_quotation (:41-51) and action_view_sale_order (:53-66): the
 * action opens the form view of the record when exactly one matches.
 */
export function selectSingleActionResId(ids: readonly bigint[]): bigint | null {
  return ids.length === 1 ? (ids[0] ?? null) : null;
}

export interface RevenueUpdateInput {
  /** opportunity.expected_revenue (Odoo applies `or 0`). */
  readonly expectedRevenue: number;
  /** order.amount_untaxed. */
  readonly orderAmountUntaxed: number;
  readonly orderCurrencyId: bigint;
  /** opportunity.company_id.currency_id; null when the lead has no company. */
  readonly opportunityCompanyCurrencyId: bigint | null;
}

/**
 * _update_revenues_from_so (:104-111): raise the expected revenue to the
 * order's untaxed total when that total is higher and the currencies match.
 * Returns the new revenue, or null when nothing changes.
 */
export function computeRevenueUpdate(input: RevenueUpdateInput): number | null {
  if (
    (input.expectedRevenue || 0) < input.orderAmountUntaxed &&
    input.opportunityCompanyCurrencyId !== null &&
    input.orderCurrencyId === input.opportunityCompanyCurrencyId
  ) {
    return input.orderAmountUntaxed;
  }
  return null;
}

/** The merge command _merge_get_fields_specific adds for order_ids. */
export type OrderMergeCommand = readonly [4, bigint];

/**
 * _merge_get_fields_specific (:98-102): merged leads keep every order, as one
 * (4, id) command per order.
 */
export function computeMergeOrderCommands(
  orderIds: readonly bigint[],
): readonly OrderMergeCommand[] {
  return orderIds.map((id): OrderMergeCommand => [4, id]);
}

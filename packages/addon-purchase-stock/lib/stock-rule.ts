// Pure ports of Odoo 20 purchase_stock stock.rule buy-route, lead-time and
// supplier selection behavior.
// Source: odoo-old/addons/purchase_stock/models/stock_rule.py
//   _compute_picking_type_code_domain :34-39
//   _onchange_action                  :41-44
//   run                               :46-57
//   _filter_warehouse_routes          :165-170
//   _get_lead_days                    :180-208
//   _pick_supplier                    :393-411
//   _is_valid_resupply_route_for_product :416-419
//   _get_non_push_pull_rule_actions    :421-424
//
// The functions take plain values: no recordset, ORM cache, database or
// translation.

/**
 * _compute_picking_type_code_domain (stock_rule.py:34-39): a buy rule
 * restricts the operation type to incoming. Odoo's base compute sets an empty
 * list, and the Python `a or [] + ['incoming']` keeps any non-empty value.
 */
export function computePickingTypeCodeDomain(input: {
  readonly action: string;
  readonly baseDomain: readonly string[];
}): readonly string[] {
  if (input.action !== 'buy') return input.baseDomain;
  return input.baseDomain.length > 0 ? input.baseDomain : ['incoming'];
}

/** _onchange_action (stock_rule.py:41-44): a buy rule has no source location. */
export function onchangeActionLocationSrc(input: {
  readonly action: string;
  readonly locationSrcId: bigint | null;
}): bigint | null {
  return input.action === 'buy' ? null : input.locationSrcId;
}

/**
 * run (stock_rule.py:46-57): a procurement routed through a buy rule also gets
 * the warehouse reception route.
 */
export function addReceptionRoute(input: {
  readonly routes: readonly {
    readonly id: bigint;
    readonly ruleActions: readonly string[];
  }[];
  readonly warehouseReceptionRouteId: bigint;
}): bigint[] {
  const routeIds = input.routes.map((route) => route.id);
  const hasBuyRule =
    input.routes.length > 0 && input.routes.some((route) => route.ruleActions.includes('buy'));
  if (!hasBuyRule) return routeIds;
  return routeIds.includes(input.warehouseReceptionRouteId)
    ? routeIds
    : [...routeIds, input.warehouseReceptionRouteId];
}

/**
 * _filter_warehouse_routes (stock_rule.py:165-170): a buy route is only valid
 * for a product with a seller or a confirmed purchase; other routes keep the
 * generic result.
 */
export function filterWarehouseRoutes(input: {
  readonly routeHasBuyRule: boolean;
  readonly hasSellerOrConfirmedPurchase: boolean;
  readonly superResult: boolean;
}): boolean {
  if (input.routeHasBuyRule) {
    return input.hasSellerOrConfirmedPurchase ? input.superResult : false;
  }
  return input.superResult;
}

/**
 * _is_valid_resupply_route_for_product (stock_rule.py:416-419): a route with
 * a buy rule needs a seller or a confirmed purchase.
 */
export function isValidResupplyRoute(input: {
  readonly routeHasBuyRule: boolean;
  readonly hasSellerOrConfirmedPurchase: boolean;
  readonly superResult: boolean;
}): boolean {
  if (input.routeHasBuyRule) return input.hasSellerOrConfirmedPurchase;
  return input.superResult;
}

/** _get_non_push_pull_rule_actions (stock_rule.py:421-424): 'buy' is added. */
export function getNonPushPullRuleActions(actions: readonly string[]): string[] {
  return [...actions, 'buy'];
}

export type DelayKey = 'total_delay' | 'purchase_delay' | 'no_vendor_found_delay' | string;

export interface LeadDaysInput {
  /** Delays computed by stock. */
  readonly baseDelays: Readonly<Record<DelayKey, number>>;
  readonly hasBuyRule: boolean;
  /** product._select_seller(quantity=None), or the supplierinfo seller. */
  readonly sellerInfo: { readonly delay: number } | null;
  /** context ignore_vendor_lead_time. */
  readonly ignoreVendorLeadTime: boolean;
  readonly companyDaysToPurchase: number;
  readonly bypassDelayDescription: boolean;
}

export interface DelayDescriptionEntry {
  readonly key:
    | 'receipt_date'
    | 'vendor_lead_time'
    | 'order_deadline'
    | 'days_to_purchase'
    | 'no_vendor_found';
  readonly days: number;
}

export interface LeadDaysResult {
  readonly delays: Readonly<Record<DelayKey, number>>;
  /** The delay description entries, keyed instead of translated. */
  readonly delayDescription: readonly DelayDescriptionEntry[];
}

/**
 * _get_lead_days (stock_rule.py:180-208): a buy rule without a seller adds a
 * year of delay; otherwise the vendor lead time (unless ignored) and the
 * company days-to-purchase are added to the cumulative delays and described.
 */
export function computeLeadDays(input: LeadDaysInput): LeadDaysResult {
  const delays: Record<DelayKey, number> = { ...input.baseDelays };
  const description: DelayDescriptionEntry[] = [];
  if (!input.hasBuyRule) return { delays, delayDescription: description };
  if (!input.sellerInfo) {
    delays.total_delay = (delays.total_delay ?? 0) + 365;
    delays.no_vendor_found_delay = (delays.no_vendor_found_delay ?? 0) + 365;
    if (!input.bypassDelayDescription) description.push({ key: 'no_vendor_found', days: 365 });
    return { delays, delayDescription: description };
  }
  if (!input.ignoreVendorLeadTime) {
    const supplierDelay = input.sellerInfo.delay;
    delays.total_delay = (delays.total_delay ?? 0) + supplierDelay;
    delays.purchase_delay = (delays.purchase_delay ?? 0) + supplierDelay;
    if (!input.bypassDelayDescription) {
      description.push({ key: 'receipt_date', days: supplierDelay });
      description.push({ key: 'vendor_lead_time', days: supplierDelay });
    }
  }
  const daysToOrder = input.companyDaysToPurchase;
  delays.total_delay = (delays.total_delay ?? 0) + daysToOrder;
  if (!input.bypassDelayDescription) {
    description.push({ key: 'order_deadline', days: daysToOrder });
    description.push({ key: 'days_to_purchase', days: daysToOrder });
  }
  return { delays, delayDescription: description };
}

export interface SellerCriteria {
  readonly partnerId: bigint | null;
  readonly quantity: number | null;
  readonly date: Date | null;
  readonly uomId: bigint | null;
  readonly params: unknown;
}

/**
 * _pick_supplier (stock_rule.py:393-411): the criteria tried in order - full,
 * then without quantity, then without date, then without UoM, then minimal,
 * then minimal without partner. Without a partner, two last fallbacks match
 * any seller, even an expired pricelist. The caller runs _select_seller on each
 * attempt.
 */
export function supplierSearchPlan(input: {
  readonly partnerId: bigint | null;
  readonly qty: number | null;
  readonly date: Date | null;
  readonly uomId: bigint | null;
  readonly params: unknown;
}): SellerCriteria[] {
  const { partnerId, qty, date, uomId, params } = input;
  const attempts: SellerCriteria[] = [
    { partnerId, quantity: qty, date, uomId, params },
    { partnerId, quantity: null, date, uomId, params },
    { partnerId, quantity: null, date: null, uomId, params },
    { partnerId, quantity: null, date: null, uomId: null, params },
    { partnerId, quantity: null, date: null, uomId: null, params: null },
  ];
  if (partnerId === null) {
    attempts.push({ partnerId: null, quantity: null, date: null, uomId: null, params: null });
  }
  return attempts;
}

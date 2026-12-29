// Pure port of the lunch web client helpers (addons/lunch/static/src,
// pinned 67611077d3ee): the dashboard and order-line getters, the search
// model state/domain merge, and the favorite field props. OWL components,
// services and RPC calls stay with the caller.

import { andDomains, domainLeaf, type OdooDomain } from './common';
import type { CalendarDate } from './dates';

export interface OrderLineView {
  readonly productUnitPrice: number;
  readonly toppingUnitPrices: readonly number[];
  readonly rawState: string;
}

/** LunchOrderLine.canEdit: sent and confirmed lines are locked. */
export function computeLineCanEdit(rawState: string): boolean {
  return !['sent', 'confirmed'].includes(rawState);
}

/**
 * LunchOrderLine.canAdd: the wallet minus the unpaid subtotal must cover the
 * product plus its toppings, and the line must be editable.
 */
export function computeLineCanAdd(values: {
  readonly line: OrderLineView;
  readonly unpaidSubtotal: number;
  readonly walletWithConfig: number;
}): boolean {
  const price = values.line.toppingUnitPrices.reduce(
    (total, toppingPrice) => total + toppingPrice,
    values.line.productUnitPrice,
  );
  return (
    computeLineCanEdit(values.line.rawState) &&
    values.walletWithConfig - values.unpaidSubtotal >= price
  );
}

const BADGE_CLASSES: Readonly<Record<string, string>> = {
  new: 'secondary',
  confirmed: 'success',
  sent: 'info',
  ordered: 'primary',
};

/** LunchOrderLine.badgeClass; an unknown state has no badge class. */
export function computeLineBadgeClass(rawState: string): string | undefined {
  return BADGE_CLASSES[rawState];
}

/** LunchOrderLine.hasToppings. */
export function computeLineHasToppings(toppings: readonly unknown[]): boolean {
  return toppings.length !== 0;
}

/** LunchDashboard.hasLines: an empty or absent list. */
export function computeDashboardHasLines(lines: readonly unknown[] | null | undefined): boolean {
  return Boolean(lines && lines.length !== 0);
}

/** LunchDashboard.canOrder: only new lines can be paid. */
export function computeDashboardCanOrder(rawState: string | null | undefined): boolean {
  return rawState === 'new';
}

/** LunchDashboard.location: the display name of the current location, if any. */
export function computeDashboardLocationName(
  userLocation: readonly [number | false, string | false] | null | undefined,
): string | null {
  return (userLocation && (userLocation[1] as string)) || null;
}

/** LunchCurrency.amount: parseFloat then two fixed digits. */
export function computeCurrencyAmount(amount: number | string): string {
  return Number.parseFloat(String(amount)).toFixed(2);
}

/** The weekday filter key of LunchSearchModel.updateDate (JS getDay: 0 is Sunday). */
export const SEARCH_DATE_FILTER_KEYS = [
  'available_on_sun',
  'available_on_mon',
  'available_on_tue',
  'available_on_wed',
  'available_on_thu',
  'available_on_fri',
  'available_on_sat',
] as const;

export function computeSearchDateFilterKey(jsWeekday: number): string | undefined {
  return SEARCH_DATE_FILTER_KEYS[jsWeekday];
}

export interface LunchSearchState {
  readonly locationId: number | null;
  readonly userId: number | null;
}

/** LunchSearchModel.exportState/_importState: both ids round-trip when truthy. */
export function mergeLunchSearchState(values: {
  readonly state: LunchSearchState;
  readonly locationId?: number | null;
  readonly userId?: number | null;
}): LunchSearchState {
  return {
    locationId: values.locationId || values.state.locationId,
    userId: values.userId || values.state.userId,
  };
}

/** LunchSearchModel._getDomain: products available at the location. */
export function buildLunchSearchDomain(domain: OdooDomain, locationId: number | null): OdooDomain {
  if (!locationId) return domain;
  return andDomains(domain, [domainLeaf('is_available_at', '=', locationId)]);
}

export interface OrderLineActionInput {
  readonly userId: number | null;
  readonly date: CalendarDate | null;
  readonly locationId: number | null;
  readonly productId: number;
  readonly orderId?: number | null;
}

/** LunchRendererMixin.openOrderLine's action. */
export function buildOrderLineAction(input: OrderLineActionInput): Record<string, unknown> {
  const context: Record<string, unknown> = {};
  if (input.userId) context.default_user_id = input.userId;
  if (input.date) context.default_date = input.date;
  if (input.locationId) context.default_lunch_location_id = input.locationId;
  const action: Record<string, unknown> = {
    res_model: 'lunch.order',
    name: 'Configure Your Order',
    type: 'ir.actions.act_window',
    views: [[false, 'form']],
    target: 'new',
    context: { ...context, default_product_id: input.productId },
  };
  if (input.orderId) action.res_id = input.orderId;
  return action;
}

/** LunchKanbanRenderer.getGroupsOrRecords: nothing before a location is known. */
export function filterKanbanGroupsOrRecords<T>(values: {
  readonly locationId: number | null;
  readonly groupsOrRecords: readonly T[];
}): readonly T[] {
  return values.locationId ? values.groupsOrRecords : [];
}

/** LunchListRenderer.setup: no records before a location is known. */
export function filterListRecords<T>(values: {
  readonly locationId: number | null;
  readonly records: readonly T[];
}): readonly T[] {
  return values.locationId ? values.records : [];
}

/** lunch_is_favorite extractProps: the widget stays editable unless readonly is set. */
export function computeFavoriteFieldReadonly(attrsReadonly: unknown): boolean {
  return Boolean(attrsReadonly);
}

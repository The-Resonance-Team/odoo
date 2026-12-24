// Pure port of the lunch dashboard controller decisions
// (addons/lunch/controllers/main.py, pinned 67611077d3ee). http routes,
// request context and ORM calls stay with the caller; this assembles the
// payloads and decides what the routes would do.

import { andDomains, domainLeaf, type OdooDomain } from './common';
import type { CalendarDate } from './dates';
import { floatRepr, floatRound, sumNumbers } from './numbers';

export const IMPERSONATION_ERROR =
  'You are trying to impersonate another user, but this can only be done by a lunch manager';

/** The state priority of _get_state. */
export const ORDER_STATE_PRIORITY = {
  new: 0,
  ordered: 1,
  sent: 2,
  confirmed: 3,
  cancelled: 4,
} as const;

export type OrderedState = keyof typeof ORDER_STATE_PRIORITY;

/** _get_state: the lowest state of the lines; null for no lines (Python min() would raise). */
export function computeLowestState(rawStates: readonly string[]): OrderedState | null {
  if (rawStates.length === 0) return null;
  let lowest: OrderedState = 'cancelled';
  let lowestPriority = Number.POSITIVE_INFINITY;
  for (const state of rawStates) {
    const priority = ORDER_STATE_PRIORITY[state as OrderedState];
    if (priority !== undefined && priority < lowestPriority) {
      lowest = state as OrderedState;
      lowestPriority = priority;
    }
  }
  return lowestPriority === Number.POSITIVE_INFINITY ? null : lowest;
}

export interface OrderLineSource {
  readonly id: number;
  readonly productId: number;
  readonly productName: string;
  readonly productPrice: number;
  readonly quantity: number;
  readonly toppingNames: readonly string[];
  readonly toppingPrices: readonly number[];
  readonly price: number;
  readonly state: string;
  readonly date: CalendarDate;
  readonly locationName: string | null;
  readonly note: string | null;
}

export interface OrderLinePayload {
  readonly id: number;
  readonly product: readonly [number, string, string, number];
  readonly toppings: readonly (readonly [string, string, number])[];
  readonly quantity: number;
  readonly price: number;
  readonly raw_state: string;
  readonly state: string;
  readonly date: CalendarDate;
  readonly location: string | null;
  readonly note: string | null;
}

/**
 * One /lunch/infos line: the unit price rounded to 2 digits, the line amounts
 * as 2-digit strings, and the translated state label.
 */
export function buildOrderLinePayload(
  line: OrderLineSource,
  translatedStates: Readonly<Record<string, string>>,
): OrderLinePayload {
  const unitPrice = floatRound(line.productPrice, 2);
  return {
    id: line.id,
    product: [line.productId, line.productName, floatRepr(unitPrice * line.quantity, 2), unitPrice],
    toppings: line.toppingNames.map((name, index) => {
      const toppingUnitPrice = floatRound(line.toppingPrices[index] ?? 0, 2);
      return [name, floatRepr(toppingUnitPrice * line.quantity, 2), toppingUnitPrice] as const;
    }),
    quantity: line.quantity,
    price: line.price,
    raw_state: line.state,
    state: translatedStates[line.state],
    date: line.date,
    location: line.locationName,
    note: line.note,
  };
}

export interface OrderTotals {
  readonly total: string;
  readonly paidSubtotal: string;
  readonly unpaidSubtotal: string;
}

/** The /lunch/infos subtotals: paid is every line no longer in 'new'. */
export function computeOrderTotals(
  lines: readonly { readonly price: number; readonly rawState: string }[],
): OrderTotals {
  const total = floatRound(sumNumbers(lines.map((line) => line.price)), 2);
  const paid = floatRound(
    sumNumbers(lines.filter((line) => line.rawState !== 'new').map((line) => line.price)),
    2,
  );
  return {
    total: floatRepr(total, 2),
    paidSubtotal: floatRepr(paid, 2),
    unpaidSubtotal: floatRepr(total - paid, 2),
  };
}

/** Lines are displayed oldest first, as lines.sorted('date') does. */
export function sortOrderLinesByDate<T extends { readonly date: CalendarDate }>(
  lines: readonly T[],
): readonly T[] {
  return [...lines].sort((left, right) =>
    left.date < right.date ? -1 : left.date > right.date ? 1 : 0,
  );
}

export interface LunchLocation {
  readonly id: number;
  readonly name: string;
  readonly address?: string | null;
  readonly companyId: number | null;
}

export interface LunchUserInfosInput {
  readonly userId: number;
  readonly userName: string;
  readonly wallet: number;
  readonly walletWithConfig: number;
  readonly isManager: boolean;
  readonly portalGroupId: number;
  readonly locations: readonly LunchLocation[];
  readonly currency: { readonly symbol: string; readonly position: 'before' | 'after' };
  readonly userLocation: LunchLocation | null;
  readonly alerts: readonly { readonly id: number; readonly message: string }[];
}

/** _make_infos, minus the location fallback (see computeDashboardLocation). */
export function buildLunchUserInfos(input: LunchUserInfosInput): Record<string, unknown> {
  return {
    username: input.userName,
    userimage: `/web/image?model=res.users&id=${input.userId}&field=avatar_128`,
    wallet: input.wallet,
    wallet_with_config: input.walletWithConfig,
    is_manager: input.isManager,
    group_portal_id: input.portalGroupId,
    locations: input.locations.map((location) => ({ id: location.id, name: location.name })),
    currency: { symbol: input.currency.symbol, position: input.currency.position },
    user_location: input.userLocation
      ? [input.userLocation.id, input.userLocation.name]
      : [false, false],
    alerts: input.alerts.map((alert) => ({ id: alert.id, message: alert.message })),
  };
}

/** The alert domain of _make_infos: available today, at the location, alert mode. */
export function buildAlertDomain(userLocationId: number | null): OdooDomain {
  return andDomains(
    domainLeaf('available_today', '=', true),
    domainLeaf('location_ids', 'in', userLocationId),
    domainLeaf('mode', '=', 'alert'),
  );
}

function hasMultiCompanyAccess(
  location: LunchLocation | null,
  allowedCompanyIds: readonly number[],
): boolean {
  return !location || location.companyId === null || allowedCompanyIds.includes(location.companyId);
}

/** /lunch/user_location_get: the user's location when allowed, else the first allowed one. */
export function resolveUserLocation(values: {
  readonly userLocation: LunchLocation | null;
  readonly allowedCompanyIds: readonly number[];
  readonly locations: readonly LunchLocation[];
}): number | null {
  if (
    !values.userLocation ||
    !hasMultiCompanyAccess(values.userLocation, values.allowedCompanyIds)
  ) {
    return (
      values.locations.find((location) => hasMultiCompanyAccess(location, values.allowedCompanyIds))
        ?.id ?? null
    );
  }
  return values.userLocation.id;
}

/**
 * _make_infos' fallback: an inaccessible or missing location is replaced by the
 * first location (any company), or kept.
 */
export function computeDashboardLocation(values: {
  readonly userLocation: LunchLocation | null;
  readonly allowedCompanyIds: readonly number[];
  readonly locations: readonly LunchLocation[];
}): LunchLocation | null {
  if (
    !values.userLocation ||
    !hasMultiCompanyAccess(values.userLocation, values.allowedCompanyIds)
  ) {
    return values.locations[0] ?? values.userLocation;
  }
  return values.userLocation;
}

/** _check_user_impersonification: a message when a non-manager impersonates, else null. */
export function checkUserImpersonation(values: {
  readonly requestedUserId: number | null;
  readonly currentUserId: number;
  readonly isManager: boolean;
}): string | null {
  if (
    values.requestedUserId !== null &&
    values.currentUserId !== values.requestedUserId &&
    !values.isManager
  ) {
    return IMPERSONATION_ERROR;
  }
  return null;
}

export interface CurrentLine {
  readonly id: number;
  readonly date: CalendarDate;
  readonly state: string;
  readonly userId: number;
}

/** _get_current_lines: from today on, not cancelled. */
export function filterCurrentLines(
  lines: readonly CurrentLine[],
  today: CalendarDate,
): readonly CurrentLine[] {
  return lines.filter((line) => line.date >= today && line.state !== 'cancelled');
}

/** /lunch/trash: sent and confirmed lines are kept. */
export function filterTrashLines(lines: readonly CurrentLine[]): readonly CurrentLine[] {
  return lines.filter((line) => line.state !== 'sent' && line.state !== 'confirmed');
}

/**
 * /lunch/pay: returns whether there were current lines at all, and the 'new'
 * lines action_order would process (Odoo returns True even when none is new).
 */
export function planPay(lines: readonly CurrentLine[]): {
  readonly returnValue: boolean;
  readonly orderLineIds: readonly number[];
} {
  if (lines.length === 0) return { returnValue: false, orderLineIds: [] };
  return {
    returnValue: true,
    orderLineIds: lines.filter((line) => line.state === 'new').map((line) => line.id),
  };
}

// Pure port of Odoo 20 fleet.vehicle.log.contract behavior.
// Source: odoo-old/addons/fleet/models/fleet_vehicle_log_contract.py (pinned
// 67611077d3ee):
//   _order                    :13
//   compute_next_year_date    :15-18
//   _compute_contract_name    :68-74
//   _compute_has_open_contract :76-85
//   _compute_days_left        :87-103
//   _update_state             :105-118
// Recordsets, the ORM, the searches and DML stay in the caller: these
// functions only decide a value.

import { addYears, type CalendarDate, compareCalendarDates, daysBetween } from './dates';
import { compareNullsFirst, compareNullsLast, descending, compareStrings } from './ordering';

// ---------------------------------------------------------------------------
// _order = 'state desc,expiration_date' (:13)
// ---------------------------------------------------------------------------

export interface ContractOrder {
  /** `state`; the column is nullable in the rewrite. */
  readonly state: string | null;
  readonly expirationDate: CalendarDate | null;
}

/**
 * _order (:13): state descending, then expiration_date ascending.
 * PostgreSQL puts NULL first for DESC and last for ASC; the Odoo order does
 * not override that. Ties keep the caller's order.
 */
export function compareContractOrder(left: ContractOrder, right: ContractOrder): number {
  const byState = compareNullsFirst(left.state, right.state, descending(compareStrings));
  if (byState !== 0) {
    return byState;
  }
  return compareNullsLast(left.expirationDate, right.expirationDate, compareCalendarDates);
}

// ---------------------------------------------------------------------------
// compute_next_year_date (:15-18)
// ---------------------------------------------------------------------------

/**
 * compute_next_year_date: the date one year later, the default expiration.
 * `relativedelta(years=1)` clamps the day (2024-02-29 becomes 2025-02-28).
 */
export function computeNextYearDate(startDate: CalendarDate): CalendarDate {
  return addYears(startDate, 1);
}

// ---------------------------------------------------------------------------
// _compute_contract_name (:68-74)
// ---------------------------------------------------------------------------

export interface ContractNameValues {
  /** `vehicle_id.name`; null when the vehicle is unset. */
  readonly vehicleName: string | null;
  /** `cost_subtype_id.name`; null when the contract type is unset. */
  readonly costSubtypeName: string | null;
}

/**
 * _compute_contract_name: the vehicle name, prefixed by the contract type
 * name when both exist. An empty vehicle name leaves the name empty, exactly
 * as Odoo assigns the (falsy) vehicle name.
 */
export function computeContractName(values: ContractNameValues): string | null {
  const name = values.vehicleName;
  if (name && values.costSubtypeName) {
    return values.costSubtypeName + ' ' + name;
  }
  return name || null;
}

// ---------------------------------------------------------------------------
// _compute_has_open_contract (:76-85)
// ---------------------------------------------------------------------------

export interface ContractKey {
  readonly vehicleId: bigint | null;
  readonly costSubtypeId: bigint | null;
}

/**
 * _compute_has_open_contract: whether this contract's (vehicle, contract
 * type) pair has an open contract whose expiration is not before today.
 * The search stays in the caller: `openContracts` are the records matching
 * `vehicle_id in self.vehicle_id.ids`, `state = 'open'` and
 * `expiration_date >= today` (Odoo parses the 'today' domain value as the
 * context today).
 */
export function computeHasOpenContract(
  contract: ContractKey,
  openContracts: readonly ContractKey[],
): boolean {
  return openContracts.some(
    (open) =>
      open.vehicleId === contract.vehicleId && open.costSubtypeId === contract.costSubtypeId,
  );
}

// ---------------------------------------------------------------------------
// _compute_days_left (:87-103)
// ---------------------------------------------------------------------------

export interface DaysLeftValues {
  readonly expirationDate: CalendarDate | null;
  readonly state: string | null;
  /** `fields.Date.context_today(self)`; the caller resolves the timezone. */
  readonly today: CalendarDate;
}

export interface DaysLeft {
  /**
   * Open or expired contracts count the days to expiration, floored at 0
   * when overdue; every other state has -1.
   */
  readonly daysLeft: number;
  /** True only when the expiration is today. */
  readonly expiresToday: boolean;
}

/**
 * _compute_days_left: for an open or expired contract with an expiration,
 * the number of days before it expires (0 once overdue) and whether it
 * expires today; -1 and false otherwise. A done contract is "closed" for
 * this compute, which is why it stops warning (test_overdue.py:80-109).
 */
export function computeDaysLeft(values: DaysLeftValues): DaysLeft {
  if (values.expirationDate && (values.state === 'open' || values.state === 'expired')) {
    const diff = daysBetween(values.today, values.expirationDate);
    return { daysLeft: diff > 0 ? diff : 0, expiresToday: diff === 0 };
  }
  return { daysLeft: -1, expiresToday: false };
}

// ---------------------------------------------------------------------------
// _update_state (:105-118)
// ---------------------------------------------------------------------------

export type ContractState = 'futur' | 'open' | 'expired';

export interface ContractStateValues {
  readonly startDate: CalendarDate | null;
  readonly expirationDate: CalendarDate | null;
  readonly state: string | null;
  /** `fields.Date.context_today(self)`. */
  readonly today: CalendarDate;
}

/**
 * _update_state: the state a contract should have today, or null when it is
 * left alone. Contracts without a start date, and the final closed and done
 * states, are never brought back. The caller maps 'futur' to action_draft,
 * 'open' to action_open and 'expired' to action_expire.
 */
export function computeContractState(values: ContractStateValues): ContractState | null {
  if (!values.startDate || values.state === 'closed' || values.state === 'done') {
    return null;
  }
  if (compareCalendarDates(values.today, values.startDate) < 0) {
    return 'futur';
  }
  if (
    !values.expirationDate ||
    (compareCalendarDates(values.startDate, values.today) <= 0 &&
      compareCalendarDates(values.today, values.expirationDate) <= 0)
  ) {
    return 'open';
  }
  return 'expired';
}

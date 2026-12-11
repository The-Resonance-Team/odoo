// Pure port of the fleet.vehicle contract-reminder decision.
// Source: odoo-old/addons/fleet/models/fleet_vehicle.py (pinned 67611077d3ee):
//   _compute_contract_reminder            :308-343
//   _search_contract_renewal_due_soon     :349-361
//   _search_get_overdue_contract_reminder :363-381
// The _read_group and the search stay in the caller: it supplies the grouped
// contract rows and the vehicle ids, and receives plain decisions.
// The host model belongs to the vehicle-core slice; this file ports only the
// contract reminder used by test_overdue.py.

import { addDays, type CalendarDate, compareCalendarDates, daysBetween } from './dates';

// ---------------------------------------------------------------------------
// _compute_contract_reminder (:308-343)
// ---------------------------------------------------------------------------

export interface ContractReminderRow {
  readonly vehicleId: bigint;
  /** `state` of the grouped row. */
  readonly state: string | null;
  /** `expiration_date:max`; the domain excludes unset expiration dates. */
  readonly expirationDate: CalendarDate;
}

export interface ContractReminder {
  /** `contract_renewal_overdue`. */
  readonly overdue: boolean;
  /** `contract_renewal_due_soon`. */
  readonly dueSoon: boolean;
  /** `contract_state`, kept so the user sees a handled contract. */
  readonly state: string | null;
}

export interface ContractReminderInput {
  /** The vehicles being computed (`self.ids`). */
  readonly vehicleIds: readonly bigint[];
  /**
   * The `_read_group` rows: domain `expiration_date != False`,
   * `vehicle_id in self.ids`, `state != 'closed'`, grouped by
   * `vehicle_id, state` with `expiration_date:max`.
   */
  readonly contracts: readonly ContractReminderRow[];
  /** `fields.Date.context_today(self)`. */
  readonly today: CalendarDate;
  /** `ir.config_parameter` `hr_fleet.delay_alert_contract`, 30 by default. */
  readonly delayAlertContract: number;
}

/**
 * _compute_contract_reminder: per vehicle, the latest expiration among its
 * non-closed contracts decides overdue (strictly before today) and due soon
 * (before today + delay). A done contract warns no more but still reports its
 * state. A vehicle without rows gets false, false and no state.
 *
 * A `_read_group` returns one row per (vehicle, state); when two states share
 * the maximum expiration, Odoo keeps whichever row the database returns
 * first. The port keeps the first row in input order; that tie order is
 * unknown (docs/diff/fleet-logs.md).
 */
export function computeContractReminders(
  input: ContractReminderInput,
): Map<bigint, ContractReminder> {
  const latest = new Map<bigint, { state: string | null; expirationDate: CalendarDate }>();
  for (const row of input.contracts) {
    const current = latest.get(row.vehicleId);
    if (!current || compareCalendarDates(current.expirationDate, row.expirationDate) < 0) {
      latest.set(row.vehicleId, { state: row.state, expirationDate: row.expirationDate });
    }
  }

  const reminders = new Map<bigint, ContractReminder>();
  for (const vehicleId of input.vehicleIds) {
    const data = latest.get(vehicleId);
    if (!data) {
      reminders.set(vehicleId, { overdue: false, dueSoon: false, state: null });
      continue;
    }
    const diff = daysBetween(input.today, data.expirationDate);
    const isDone = data.state === 'done';
    const overdue = !isDone && diff < 0;
    const dueSoon = !isDone && !overdue && diff < input.delayAlertContract;
    reminders.set(vehicleId, { overdue, dueSoon, state: data.state });
  }
  return reminders;
}

// ---------------------------------------------------------------------------
// _search_contract_renewal_due_soon (:349-361)
// ---------------------------------------------------------------------------

export interface RenewalContract {
  /** `expiration_date`; null is Odoo's False. */
  readonly expirationDate: CalendarDate | null;
  readonly state: string | null;
}

/**
 * _search_contract_renewal_due_soon: whether any contract expires strictly
 * after today and strictly before today + delay, in an open or expired state.
 * Odoo returns NotImplemented for an operator other than 'in'; the caller
 * owns the search protocol, this predicate is the domain body.
 */
export function matchesContractRenewalDueSoon(
  contracts: readonly RenewalContract[],
  today: CalendarDate,
  delayAlertContract: number,
): boolean {
  const limitDate = addDays(today, delayAlertContract);
  return contracts.some(
    (contract) =>
      contract.expirationDate !== null &&
      compareCalendarDates(contract.expirationDate, today) > 0 &&
      compareCalendarDates(contract.expirationDate, limitDate) < 0 &&
      (contract.state === 'open' || contract.state === 'expired'),
  );
}

// ---------------------------------------------------------------------------
// _search_get_overdue_contract_reminder (:363-381)
// ---------------------------------------------------------------------------

/**
 * _search_get_overdue_contract_reminder: whether the vehicle has a contract
 * that expired before today in an open or expired state, and no contract
 * still running or coming (state open or futur, expiration today or later).
 * The second term is the `!` of Odoo's domain: a new contract resolves the
 * warning.
 */
export function matchesContractRenewalOverdue(
  contracts: readonly RenewalContract[],
  today: CalendarDate,
): boolean {
  const hasOverdue = contracts.some(
    (contract) =>
      contract.expirationDate !== null &&
      compareCalendarDates(contract.expirationDate, today) < 0 &&
      (contract.state === 'open' || contract.state === 'expired'),
  );
  if (!hasOverdue) {
    return false;
  }
  const hasNewer = contracts.some(
    (contract) =>
      contract.expirationDate !== null &&
      compareCalendarDates(contract.expirationDate, today) >= 0 &&
      (contract.state === 'open' || contract.state === 'futur'),
  );
  return !hasNewer;
}

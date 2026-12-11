// Pure ports of fleet.vehicle contract reminder behavior.
// Source: odoo-old/addons/fleet/models/fleet_vehicle.py (pinned 67611077d3ee).
// The `_read_group` rows are inputs; these functions decide the flags.

/** A `YYYY-MM-DD` date, as Odoo's Date fields serialize. */
export type DateOnly = string;

function dateToEpochDay(date: DateOnly): number {
  const [year, month, day] = date.split('-').map(Number);
  return Date.UTC(year, month - 1, day) / 86_400_000;
}

function addDays(date: DateOnly, days: number): DateOnly {
  const epoch = dateToEpochDay(date) + days;
  return new Date(epoch * 86_400_000).toISOString().slice(0, 10);
}

export interface ContractExpirationRow {
  readonly state: string;
  readonly expirationDate: DateOnly;
}

/**
 * The `prepared_data` loop of `_compute_contract_reminder`
 * (fleet_vehicle.py:308-343): `_read_group` yields one row per (vehicle,
 * state) with the max expiration date; the row kept is the one with the
 * latest expiration, and a later row wins only when it is strictly later.
 */
export function selectLatestContractExpiration(
  rows: ReadonlyArray<ContractExpirationRow>,
): ContractExpirationRow | null {
  let selected: ContractExpirationRow | null = null;
  for (const row of rows) {
    if (
      selected === null ||
      dateToEpochDay(selected.expirationDate) < dateToEpochDay(row.expirationDate)
    ) {
      selected = row;
    }
  }
  return selected;
}

export interface ContractReminder {
  readonly contractRenewalOverdue: boolean;
  readonly contractRenewalDueSoon: boolean;
  readonly contractState: string | null;
}

/**
 * `_compute_contract_reminder` (fleet_vehicle.py:308-343), per record: a done
 * contract no longer warns; overdue is a negative day difference, due soon a
 * difference below the alert delay; the state is still shown.
 */
export function computeContractReminder(
  selected: ContractExpirationRow | null,
  currentDate: DateOnly,
  delayAlertContract: number,
): ContractReminder {
  if (selected === null) {
    return {
      contractRenewalOverdue: false,
      contractRenewalDueSoon: false,
      contractState: null,
    };
  }
  const diffDays = dateToEpochDay(selected.expirationDate) - dateToEpochDay(currentDate);
  const isDone = selected.state === 'done';
  const contractRenewalOverdue = !isDone && diffDays < 0;
  const contractRenewalDueSoon =
    !isDone && !contractRenewalOverdue && diffDays < delayAlertContract;
  return {
    contractRenewalOverdue,
    contractRenewalDueSoon,
    contractState: selected.state,
  };
}

export interface ContractRow {
  readonly expirationDate: DateOnly | null;
  readonly state: string;
}

/**
 * `_search_contract_renewal_due_soon` (fleet_vehicle.py:349-361): any
 * contract expiring after today, before today + delay, in open/expired.
 */
export function matchesContractRenewalDueSoon(
  contracts: ReadonlyArray<ContractRow>,
  today: DateOnly,
  delayAlertContract: number,
): boolean {
  const limitDate = addDays(today, delayAlertContract);
  return contracts.some(
    (contract) =>
      contract.expirationDate !== null &&
      contract.expirationDate > today &&
      contract.expirationDate < limitDate &&
      (contract.state === 'open' || contract.state === 'expired'),
  );
}

/**
 * `_search_get_overdue_contract_reminder` (fleet_vehicle.py:363-381): an
 * expired open/expired contract, unless an open/futur contract has already
 * been created to resolve it.
 */
export function matchesOverdueContractSearch(
  contracts: ReadonlyArray<ContractRow>,
  today: DateOnly,
): boolean {
  const hasOverdue = contracts.some(
    (contract) =>
      contract.expirationDate !== null &&
      contract.expirationDate < today &&
      (contract.state === 'open' || contract.state === 'expired'),
  );
  const hasResolution = contracts.some(
    (contract) =>
      contract.expirationDate !== null &&
      contract.expirationDate >= today &&
      (contract.state === 'open' || contract.state === 'futur'),
  );
  return hasOverdue && !hasResolution;
}

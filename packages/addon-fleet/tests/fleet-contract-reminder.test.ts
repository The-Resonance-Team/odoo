import { describe, expect, test } from 'bun:test';
import {
  computeContractReminders,
  computeContractState,
  matchesContractRenewalDueSoon,
  matchesContractRenewalOverdue,
} from '../index';

// Odoo 20 source: odoo-old/addons/fleet/models/fleet_vehicle.py
//   _compute_contract_reminder :308-343,
//   _search_contract_renewal_due_soon :349-361,
//   _search_get_overdue_contract_reminder :363-381.
// Cases: odoo-old/addons/fleet/tests/test_overdue.py.

const TODAY = '2026-12-11';
const DELAY = 30;

/** The state fleet.vehicle.log.contract._update_state gives after create. */
function stateOf(expirationDate: string): string {
  return (
    computeContractState({
      startDate: TODAY,
      expirationDate,
      state: 'futur',
      today: TODAY,
    }) ?? 'futur'
  );
}

describe('matchesContractRenewalDueSoon (fleet_vehicle.py:349-361)', () => {
  // Case: test_overdue.py:10-46 (test_search_renewal), car_2 expires in 10 days.
  test('an open contract expiring within the delay is due soon', () => {
    const contract = { expirationDate: '2026-12-21', state: stateOf('2026-12-21') };
    expect(contract.state).toBe('open');
    expect(matchesContractRenewalDueSoon([contract], TODAY, DELAY)).toBe(true);
  });

  test('an expired contract is not due soon', () => {
    expect(
      matchesContractRenewalDueSoon(
        [{ expirationDate: '2026-12-01', state: 'expired' }],
        TODAY,
        DELAY,
      ),
    ).toBe(false);
  });

  test('the expiration must be strictly after today', () => {
    expect(
      matchesContractRenewalDueSoon([{ expirationDate: TODAY, state: 'open' }], TODAY, DELAY),
    ).toBe(false);
  });

  test('the delay bound is exclusive', () => {
    expect(
      matchesContractRenewalDueSoon(
        [{ expirationDate: '2027-01-10', state: 'open' }],
        TODAY,
        DELAY,
      ),
    ).toBe(false);
    expect(
      matchesContractRenewalDueSoon(
        [{ expirationDate: '2027-01-09', state: 'open' }],
        TODAY,
        DELAY,
      ),
    ).toBe(true);
  });

  test('a futur contract is not due soon', () => {
    expect(
      matchesContractRenewalDueSoon(
        [{ expirationDate: '2026-12-21', state: 'futur' }],
        TODAY,
        DELAY,
      ),
    ).toBe(false);
  });
});

describe('matchesContractRenewalOverdue (fleet_vehicle.py:363-381)', () => {
  // Case: test_overdue.py:10-46 (test_search_renewal), car_1 expired 10 days ago.
  test('a contract expired before today is overdue', () => {
    const contract = { expirationDate: '2026-12-01', state: stateOf('2026-12-01') };
    expect(contract.state).toBe('expired');
    expect(matchesContractRenewalOverdue([contract], TODAY)).toBe(true);
  });

  // Case: test_overdue.py:48-78 (test_exclude_resolved_vehicles_from_overdue).
  test('a newer open contract resolves the overdue one', () => {
    expect(
      matchesContractRenewalOverdue(
        [
          { expirationDate: '2026-12-09', state: 'expired' },
          { expirationDate: '2027-12-11', state: 'open' },
        ],
        TODAY,
      ),
    ).toBe(false);
  });

  test('a futur contract expiring today or later also resolves it', () => {
    expect(
      matchesContractRenewalOverdue(
        [
          { expirationDate: '2026-12-01', state: 'expired' },
          { expirationDate: TODAY, state: 'futur' },
        ],
        TODAY,
      ),
    ).toBe(false);
  });

  // Case: test_overdue.py:80-109 (test_done_contract_not_overdue).
  test('a done contract is not overdue', () => {
    expect(
      matchesContractRenewalOverdue([{ expirationDate: '2026-12-01', state: 'done' }], TODAY),
    ).toBe(false);
  });

  test('an expiration today is not overdue', () => {
    expect(matchesContractRenewalOverdue([{ expirationDate: TODAY, state: 'open' }], TODAY)).toBe(
      false,
    );
  });

  test('without an expired contract there is nothing overdue', () => {
    expect(matchesContractRenewalOverdue([], TODAY)).toBe(false);
  });
});

describe('computeContractReminders (_compute_contract_reminder, :308-343)', () => {
  const vehicle = 1n;

  test('a contract expiring in 10 days is due soon, not overdue', () => {
    const reminders = computeContractReminders({
      vehicleIds: [vehicle],
      contracts: [{ vehicleId: vehicle, state: 'open', expirationDate: '2026-12-21' }],
      today: TODAY,
      delayAlertContract: DELAY,
    });
    expect(reminders.get(vehicle)).toEqual({ overdue: false, dueSoon: true, state: 'open' });
  });

  test('a contract expired 10 days ago is overdue', () => {
    const reminders = computeContractReminders({
      vehicleIds: [vehicle],
      contracts: [{ vehicleId: vehicle, state: 'expired', expirationDate: '2026-12-01' }],
      today: TODAY,
      delayAlertContract: DELAY,
    });
    expect(reminders.get(vehicle)).toEqual({ overdue: true, dueSoon: false, state: 'expired' });
  });

  test('the latest expiration decides when several contracts exist', () => {
    const reminders = computeContractReminders({
      vehicleIds: [vehicle],
      contracts: [
        { vehicleId: vehicle, state: 'expired', expirationDate: '2026-12-09' },
        { vehicleId: vehicle, state: 'open', expirationDate: '2027-12-11' },
      ],
      today: TODAY,
      delayAlertContract: DELAY,
    });
    expect(reminders.get(vehicle)).toEqual({ overdue: false, dueSoon: false, state: 'open' });
  });

  test('a done contract warns no more but keeps its state', () => {
    const reminders = computeContractReminders({
      vehicleIds: [vehicle],
      contracts: [{ vehicleId: vehicle, state: 'done', expirationDate: '2026-12-01' }],
      today: TODAY,
      delayAlertContract: DELAY,
    });
    expect(reminders.get(vehicle)).toEqual({ overdue: false, dueSoon: false, state: 'done' });
  });

  test('a vehicle without contracts gets no warning', () => {
    const reminders = computeContractReminders({
      vehicleIds: [vehicle, 2n],
      contracts: [{ vehicleId: vehicle, state: 'open', expirationDate: '2026-12-21' }],
      today: TODAY,
      delayAlertContract: DELAY,
    });
    expect(reminders.get(2n)).toEqual({ overdue: false, dueSoon: false, state: null });
  });

  test('a negative delay flags overdue contracts only', () => {
    const reminders = computeContractReminders({
      vehicleIds: [vehicle],
      contracts: [{ vehicleId: vehicle, state: 'open', expirationDate: '2026-12-09' }],
      today: TODAY,
      delayAlertContract: -5,
    });
    expect(reminders.get(vehicle)).toEqual({ overdue: true, dueSoon: false, state: 'open' });
  });
});

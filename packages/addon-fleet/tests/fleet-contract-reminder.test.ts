import { describe, expect, test } from 'bun:test';

import {
  computeContractReminder,
  matchesContractRenewalDueSoon,
  matchesOverdueContractSearch,
  selectLatestContractExpiration,
} from '../index';

// Odoo 20 source: odoo-old/addons/fleet/models/fleet_vehicle.py
// (pinned 67611077d3ee). Odoo cases: addons/fleet/tests/test_overdue.py.

const TODAY = '2026-12-11';

describe('selectLatestContractExpiration (_compute_contract_reminder, :308-343)', () => {
  test('the latest expiration wins and carries its state', () => {
    expect(
      selectLatestContractExpiration([
        { state: 'expired', expirationDate: '2026-12-01' },
        { state: 'open', expirationDate: '2027-12-01' },
      ]),
    ).toEqual({ state: 'open', expirationDate: '2027-12-01' });
  });

  test('a tie keeps the first row, like the strict comparison', () => {
    expect(
      selectLatestContractExpiration([
        { state: 'open', expirationDate: '2027-01-01' },
        { state: 'done', expirationDate: '2027-01-01' },
      ]),
    ).toEqual({ state: 'open', expirationDate: '2027-01-01' });
  });

  test('no contract selects nothing', () => {
    expect(selectLatestContractExpiration([])).toBeNull();
  });
});

describe('computeContractReminder (_compute_contract_reminder, :308-343)', () => {
  test('a contract expiring in 10 days is due soon', () => {
    // test_overdue.py test_search_renewal: +10 days with the default 30 delay.
    expect(
      computeContractReminder({ state: 'open', expirationDate: '2026-12-21' }, TODAY, 30),
    ).toEqual({
      contractRenewalOverdue: false,
      contractRenewalDueSoon: true,
      contractState: 'open',
    });
  });

  test('a contract expired 10 days ago is overdue', () => {
    expect(
      computeContractReminder({ state: 'open', expirationDate: '2026-12-01' }, TODAY, 30),
    ).toEqual({
      contractRenewalOverdue: true,
      contractRenewalDueSoon: false,
      contractState: 'open',
    });
  });

  test('a done contract no longer warns but keeps its state', () => {
    // test_overdue.py test_done_contract_not_overdue.
    expect(
      computeContractReminder({ state: 'done', expirationDate: '2026-12-01' }, TODAY, 30),
    ).toEqual({
      contractRenewalOverdue: false,
      contractRenewalDueSoon: false,
      contractState: 'done',
    });
  });

  test('the delay boundary is strict', () => {
    // diff < delay_alert_contract: exactly 30 days is not due soon.
    expect(
      computeContractReminder({ state: 'open', expirationDate: '2027-01-10' }, TODAY, 30)
        .contractRenewalDueSoon,
    ).toBe(false);
  });

  test('no contract clears every flag and the state', () => {
    expect(computeContractReminder(null, TODAY, 30)).toEqual({
      contractRenewalOverdue: false,
      contractRenewalDueSoon: false,
      contractState: null,
    });
  });
});

describe('matchesContractRenewalDueSoon (_search_contract_renewal_due_soon, :349-361)', () => {
  test('an open contract expiring in 10 days matches', () => {
    expect(
      matchesContractRenewalDueSoon([{ expirationDate: '2026-12-21', state: 'open' }], TODAY, 30),
    ).toBe(true);
  });

  test('the bounds are strict: today and today + delay do not match', () => {
    expect(
      matchesContractRenewalDueSoon([{ expirationDate: TODAY, state: 'open' }], TODAY, 30),
    ).toBe(false);
    expect(
      matchesContractRenewalDueSoon([{ expirationDate: '2027-01-10', state: 'open' }], TODAY, 30),
    ).toBe(false);
  });

  test('only open and expired contracts match', () => {
    expect(
      matchesContractRenewalDueSoon([{ expirationDate: '2026-12-21', state: 'done' }], TODAY, 30),
    ).toBe(false);
  });
});

describe('matchesOverdueContractSearch (_search_get_overdue_contract_reminder, :363-381)', () => {
  test('an expired open contract matches', () => {
    expect(
      matchesOverdueContractSearch([{ expirationDate: '2026-12-01', state: 'open' }], TODAY),
    ).toBe(true);
  });

  test('an open future contract resolves the overdue contract', () => {
    // test_overdue.py test_exclude_resolved_vehicles_from_overdue.
    expect(
      matchesOverdueContractSearch(
        [
          { expirationDate: '2026-12-09', state: 'open' },
          { expirationDate: '2027-12-11', state: 'open' },
        ],
        TODAY,
      ),
    ).toBe(false);
  });

  test('a done contract does not count as overdue', () => {
    expect(
      matchesOverdueContractSearch([{ expirationDate: '2026-12-01', state: 'done' }], TODAY),
    ).toBe(false);
  });

  test('a futur contract from today also resolves it', () => {
    expect(
      matchesOverdueContractSearch(
        [
          { expirationDate: '2026-12-01', state: 'expired' },
          { expirationDate: TODAY, state: 'futur' },
        ],
        TODAY,
      ),
    ).toBe(false);
  });
});

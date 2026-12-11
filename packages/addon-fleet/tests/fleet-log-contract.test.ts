import { describe, expect, test } from 'bun:test';
import {
  compareContractOrder,
  computeContractName,
  computeContractState,
  computeDaysLeft,
  computeHasOpenContract,
  computeNextYearDate,
} from '../index';

// Odoo 20 source: odoo-old/addons/fleet/models/fleet_vehicle_log_contract.py
// (pinned 67611077d3ee). Odoo has no unit test for these computes; the
// expected values are transcribed from the source.

describe('_order = "state desc,expiration_date" (:13)', () => {
  test('a higher state comes first', () => {
    const contracts = [
      { state: 'futur', expirationDate: '2026-01-01' },
      { state: 'open', expirationDate: '2027-01-01' },
    ];
    expect(contracts.sort(compareContractOrder).map((c) => c.state)).toEqual(['open', 'futur']);
  });

  test('equal states sort by expiration ascending, NULL last', () => {
    const contracts = [
      { state: 'open', expirationDate: null },
      { state: 'open', expirationDate: '2026-05-01' },
      { state: 'open', expirationDate: '2026-01-01' },
    ];
    expect(contracts.sort(compareContractOrder).map((c) => c.expirationDate)).toEqual([
      '2026-01-01',
      '2026-05-01',
      null,
    ]);
  });

  test('a NULL state sorts first like PostgreSQL DESC', () => {
    const contracts = [
      { state: 'open', expirationDate: null },
      { state: null, expirationDate: null },
    ];
    expect(contracts.sort(compareContractOrder)[0]?.state).toBeNull();
  });
});

describe('computeNextYearDate (compute_next_year_date, :15-18)', () => {
  test('adds one year', () => {
    expect(computeNextYearDate('2025-03-15')).toBe('2026-03-15');
  });

  test('a leap day clamps to February 28 like relativedelta', () => {
    expect(computeNextYearDate('2024-02-29')).toBe('2025-02-28');
  });

  test('a year across a leap year keeps the day', () => {
    expect(computeNextYearDate('2023-02-28')).toBe('2024-02-28');
  });
});

describe('computeContractName (_compute_contract_name, :68-74)', () => {
  test('the contract type prefixes the vehicle name', () => {
    expect(computeContractName({ vehicleName: 'A3', costSubtypeName: 'Insurance' })).toBe(
      'Insurance A3',
    );
  });

  test('without a contract type the vehicle name is kept', () => {
    expect(computeContractName({ vehicleName: 'A3', costSubtypeName: null })).toBe('A3');
  });

  test('without a vehicle the name is the falsy vehicle name itself', () => {
    // Odoo assigns record.vehicle_id.name: False stays False, '' stays ''.
    expect(computeContractName({ vehicleName: null, costSubtypeName: 'Insurance' })).toBeNull();
    expect(computeContractName({ vehicleName: '', costSubtypeName: 'Insurance' })).toBe('');
  });
});

describe('computeHasOpenContract (_compute_has_open_contract, :76-85)', () => {
  const open = { vehicleId: 1n, costSubtypeId: 10n };

  test('a matching open contract of the same vehicle and type is found', () => {
    expect(computeHasOpenContract({ vehicleId: 1n, costSubtypeId: 10n }, [open])).toBe(true);
  });

  test('another contract type does not match', () => {
    expect(computeHasOpenContract({ vehicleId: 1n, costSubtypeId: 11n }, [open])).toBe(false);
  });

  test('another vehicle does not match', () => {
    expect(computeHasOpenContract({ vehicleId: 2n, costSubtypeId: 10n }, [open])).toBe(false);
  });

  test('no open contracts means false', () => {
    expect(computeHasOpenContract(open, [])).toBe(false);
  });
});

describe('computeDaysLeft (_compute_days_left, :87-103)', () => {
  const today = '2026-12-11';

  test('an open contract counts the days to expiration', () => {
    expect(computeDaysLeft({ expirationDate: '2026-12-21', state: 'open', today })).toEqual({
      daysLeft: 10,
      expiresToday: false,
    });
  });

  test('an expired contract still counts the days left', () => {
    expect(computeDaysLeft({ expirationDate: '2026-12-21', state: 'expired', today })).toEqual({
      daysLeft: 10,
      expiresToday: false,
    });
  });

  test('an overdue contract reports 0 days', () => {
    expect(computeDaysLeft({ expirationDate: '2026-12-01', state: 'open', today })).toEqual({
      daysLeft: 0,
      expiresToday: false,
    });
  });

  test('an expiration today reports 0 days and expires today', () => {
    expect(computeDaysLeft({ expirationDate: today, state: 'expired', today })).toEqual({
      daysLeft: 0,
      expiresToday: true,
    });
  });

  test('a done contract reports -1, as test_overdue.py:80-109 asserts', () => {
    expect(computeDaysLeft({ expirationDate: '2026-12-01', state: 'done', today })).toEqual({
      daysLeft: -1,
      expiresToday: false,
    });
  });

  test('a closed or future contract reports -1', () => {
    for (const state of ['closed', 'futur', null]) {
      expect(computeDaysLeft({ expirationDate: '2026-12-21', state, today })).toEqual({
        daysLeft: -1,
        expiresToday: false,
      });
    }
  });

  test('without an expiration date reports -1', () => {
    expect(computeDaysLeft({ expirationDate: null, state: 'open', today })).toEqual({
      daysLeft: -1,
      expiresToday: false,
    });
  });
});

describe('computeContractState (_update_state, :105-118)', () => {
  const today = '2026-12-11';
  const base = { startDate: '2026-12-01', expirationDate: '2026-12-31', state: 'futur', today };

  test('a contract starting later is future', () => {
    expect(computeContractState({ ...base, startDate: '2027-01-01' })).toBe('futur');
  });

  test('a contract running today is open', () => {
    expect(computeContractState(base)).toBe('open');
  });

  test('an open-ended contract is open from its start', () => {
    expect(computeContractState({ ...base, expirationDate: null })).toBe('open');
  });

  test('a contract past its expiration is expired', () => {
    expect(computeContractState({ ...base, expirationDate: '2026-12-10' })).toBe('expired');
  });

  test('both bounds are inclusive', () => {
    expect(computeContractState({ ...base, startDate: today, expirationDate: today })).toBe('open');
  });

  test('done and closed are final', () => {
    expect(
      computeContractState({ ...base, state: 'done', expirationDate: '2026-01-01' }),
    ).toBeNull();
    expect(
      computeContractState({ ...base, state: 'closed', expirationDate: '2026-01-01' }),
    ).toBeNull();
  });

  test('a contract without a start date is left alone', () => {
    expect(computeContractState({ ...base, startDate: null })).toBeNull();
  });
});

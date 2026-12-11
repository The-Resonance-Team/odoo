import { describe, expect, test } from 'bun:test';

import {
  collectPlanToChangeTargets,
  computeDriverHistoryData,
  matchesDriverChangeCleanup,
  planAcceptDriverChange,
  planDriverChangeCleanup,
  selectFutureDriverExistingVehicleIds,
  selectFutureDriverVehicleTypes,
  selectPlanToChangeVehicleIds,
  selectTrackLogSubtype,
} from '../index';

// Odoo 20 source: odoo-old/addons/fleet/models/fleet_vehicle.py
// (pinned 67611077d3ee). Odoo cases: addons/fleet/tests/test_plan_to_change.py
// and addons/fleet/tests/test_access_rights.py.

const MODELS = new Map<bigint, string>([
  [1n, 'car'],
  [2n, 'bike'],
]);

describe('collectPlanToChangeTargets (create, :383-413)', () => {
  test('a future driver on a car targets that driver', () => {
    expect(collectPlanToChangeTargets([{ modelId: 1n, futureDriverId: 10n }], MODELS, 99n)).toEqual(
      { carDriverIds: [10n], bikeDriverIds: [] },
    );
  });

  test('a future driver on a bike targets the bike group', () => {
    expect(collectPlanToChangeTargets([{ modelId: 2n, futureDriverId: 11n }], MODELS, 99n)).toEqual(
      { carDriverIds: [], bikeDriverIds: [11n] },
    );
  });

  test('the waiting-list state skips the target', () => {
    expect(
      collectPlanToChangeTargets([{ modelId: 1n, futureDriverId: 10n, stateId: 99n }], MODELS, 99n),
    ).toEqual({ carDriverIds: [], bikeDriverIds: [] });
  });

  test('no future driver or an unknown model targets nothing', () => {
    expect(collectPlanToChangeTargets([{ modelId: 1n, driverId: 10n }], MODELS, 99n)).toEqual({
      carDriverIds: [],
      bikeDriverIds: [],
    });
    expect(collectPlanToChangeTargets([{ modelId: 9n, futureDriverId: 10n }], MODELS, 99n)).toEqual(
      { carDriverIds: [], bikeDriverIds: [] },
    );
  });

  test('duplicate drivers collapse to one target', () => {
    expect(
      collectPlanToChangeTargets(
        [
          { modelId: 1n, futureDriverId: 10n },
          { modelId: 1n, futureDriverId: 10n },
        ],
        MODELS,
        99n,
      ),
    ).toEqual({ carDriverIds: [10n], bikeDriverIds: [] });
  });
});

describe('selectPlanToChangeVehicleIds (create searches, :395-408)', () => {
  const vehicles = [
    { id: 1n, driverId: 10n, vehicleType: 'car' },
    { id: 2n, driverId: 20n, vehicleType: 'car' },
    { id: 3n, driverId: 10n, vehicleType: 'bike' },
    { id: 4n, driverId: 10n, vehicleType: 'other' },
  ];

  test('only the matching driver and vehicle type are marked', () => {
    // test_access_rights.py test_change_future_driver: car1's future driver
    // marks car2 only, not bike2.
    expect(
      selectPlanToChangeVehicleIds(vehicles, {
        carDriverIds: [10n],
        bikeDriverIds: [10n],
      }),
    ).toEqual([1n, 3n]);
  });

  test('no target marks nothing', () => {
    expect(selectPlanToChangeVehicleIds(vehicles, { carDriverIds: [], bikeDriverIds: [] })).toEqual(
      [],
    );
  });
});

describe('selectFutureDriverVehicleTypes (write, :426-447)', () => {
  const vehicles = [
    { id: 1n, stateId: 5n, vehicleType: 'car' },
    { id: 2n, stateId: 6n, vehicleType: 'bike' },
    { id: 3n, stateId: null, vehicleType: 'other' },
  ];

  test('waiting-list and new-request states are excluded', () => {
    expect(selectFutureDriverVehicleTypes(vehicles, undefined, 5n, 6n)).toEqual(['other']);
  });

  test('without a waiting-list state every type is kept', () => {
    expect(selectFutureDriverVehicleTypes(vehicles, undefined, null, 6n)).toEqual([
      'car',
      'bike',
      'other',
    ]);
  });

  test('a state in the write values overrides the record state', () => {
    expect(selectFutureDriverVehicleTypes(vehicles, 6n, 5n, 6n)).toEqual([]);
  });

  test('an unset state equals an unset new-request state, like False == False', () => {
    // vehicle 3 has no state and the new-request xmlid is missing: False == False.
    expect(selectFutureDriverVehicleTypes(vehicles, undefined, 5n, null)).toEqual(['bike']);
  });
});

describe('selectFutureDriverExistingVehicleIds (write read group, :426-447)', () => {
  const vehicles = [
    { id: 1n, driverId: 10n, vehicleType: 'car' },
    { id: 2n, driverId: 10n, vehicleType: 'bike' },
    { id: 3n, driverId: 10n, vehicleType: 'other' },
    { id: 4n, driverId: 20n, vehicleType: 'car' },
  ];

  test('only car and bike groups are marked and written records are excluded', () => {
    expect(
      selectFutureDriverExistingVehicleIds(vehicles, 10n, ['car', 'bike'], new Set([2n])),
    ).toEqual([1n]);
  });

  test('a future driver without matching vehicles yields nothing', () => {
    expect(selectFutureDriverExistingVehicleIds(vehicles, 99n, ['car'], new Set())).toEqual([]);
  });
});

describe('planDriverChangeCleanup (write cleanup, :450-481)', () => {
  test('a driver becoming the future driver clears both fields', () => {
    // test_plan_to_change.py test_01: car A driver Bob, future Bob.
    expect(
      planDriverChangeCleanup(
        [{ id: 1n, driverId: 10n, futureDriverId: 10n, vehicleType: 'car' }],
        { futureDriverId: 10n },
      ),
    ).toEqual({
      updates: [{ vehicleId: 1n, futureDriverId: null, planToChangeVehicle: false }],
      cleanupKeys: [{ driverId: 10n, vehicleType: 'car' }],
      finalValues: { futureDriverId: null, planToChangeVehicle: false },
    });
  });

  test('different drivers are left alone', () => {
    expect(
      planDriverChangeCleanup(
        [{ id: 1n, driverId: 10n, futureDriverId: 20n, vehicleType: 'car' }],
        { futureDriverId: 20n },
      ),
    ).toEqual({
      updates: [],
      cleanupKeys: [],
      finalValues: { futureDriverId: 20n },
    });
  });

  test('the vals mutation stops a second match in a multi-record write', () => {
    // The source sets vals['future_driver_id'] = False after the first match,
    // so the next record compares against False, not its own future driver.
    const result = planDriverChangeCleanup(
      [
        { id: 1n, driverId: 10n, futureDriverId: null, vehicleType: 'car' },
        { id: 2n, driverId: 10n, futureDriverId: null, vehicleType: 'car' },
      ],
      { futureDriverId: 10n },
    );
    expect(result.updates.map((update) => update.vehicleId)).toEqual([1n]);
  });

  test('a driver_id write also matches the record future driver', () => {
    expect(
      planDriverChangeCleanup(
        [{ id: 1n, driverId: 10n, futureDriverId: 20n, vehicleType: 'bike' }],
        { driverId: 20n },
      ).cleanupKeys,
    ).toEqual([{ driverId: 20n, vehicleType: 'bike' }]);
  });
});

describe('matchesDriverChangeCleanup (cleanup domain, :466-481)', () => {
  const keys = [{ driverId: 10n, vehicleType: 'car' }];

  test('same future driver and type outside the written records matches', () => {
    // test_plan_to_change.py test_04: car B and car C are cleared; car D
    // (future Alice) and bike E (bike) are not.
    expect(
      matchesDriverChangeCleanup(
        { id: 2n, driverId: 20n, futureDriverId: 10n, vehicleType: 'car' },
        keys,
        new Set([1n]),
      ),
    ).toBe(true);
  });

  test('written records, other types and other drivers do not match', () => {
    expect(
      matchesDriverChangeCleanup(
        { id: 1n, driverId: 20n, futureDriverId: 10n, vehicleType: 'car' },
        keys,
        new Set([1n]),
      ),
    ).toBe(false);
    expect(
      matchesDriverChangeCleanup(
        { id: 2n, driverId: 20n, futureDriverId: 10n, vehicleType: 'bike' },
        keys,
        new Set(),
      ),
    ).toBe(false);
    expect(
      matchesDriverChangeCleanup(
        { id: 2n, driverId: 20n, futureDriverId: 11n, vehicleType: 'car' },
        keys,
        new Set(),
      ),
    ).toBe(false);
  });
});

describe('planAcceptDriverChange (action_accept_driver_change, :500-512)', () => {
  const selfVehicle = {
    id: 1n,
    driverId: 10n,
    futureDriverId: 20n,
    vehicleType: 'car',
    planToChangeVehicle: true,
  };
  const allVehicles = [
    selfVehicle,
    { id: 2n, driverId: 20n, futureDriverId: null, vehicleType: 'car', planToChangeVehicle: false },
    {
      id: 3n,
      driverId: 20n,
      futureDriverId: null,
      vehicleType: 'bike',
      planToChangeVehicle: false,
    },
  ];

  test('other cars driven by the future driver are cleared first', () => {
    expect(planAcceptDriverChange(selfVehicle, allVehicles)).toEqual({
      clearedVehicleIds: [2n],
      acceptedValues: {
        driverId: 20n,
        futureDriverId: null,
        planToChangeVehicle: false,
      },
    });
  });

  test('without a future driver nothing is cleared', () => {
    expect(planAcceptDriverChange({ ...selfVehicle, futureDriverId: null }, allVehicles)).toEqual({
      clearedVehicleIds: [],
      acceptedValues: {
        driverId: null,
        futureDriverId: null,
        planToChangeVehicle: false,
      },
    });
  });
});

describe('driver history and tracking helpers (:484-490, :544-548)', () => {
  test('the assignation log values are vehicle, driver and today', () => {
    expect(computeDriverHistoryData(1n, 5n, '2026-12-11')).toEqual({
      vehicleId: 1n,
      driverId: 5n,
      dateStart: '2026-12-11',
    });
  });

  test('driver changes use the fleet subtype', () => {
    expect(selectTrackLogSubtype(['driver_id'], 'mail.mt_note')).toBe(
      'fleet.mt_fleet_driver_updated',
    );
    expect(selectTrackLogSubtype(['future_driver_id'], 'mail.mt_note')).toBe(
      'fleet.mt_fleet_driver_updated',
    );
  });

  test('other tracked fields keep the inherited subtype', () => {
    expect(selectTrackLogSubtype(['description'], 'mail.mt_note')).toBe('mail.mt_note');
  });
});

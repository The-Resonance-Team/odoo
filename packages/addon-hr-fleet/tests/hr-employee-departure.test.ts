import { describe, expect, test } from 'bun:test';

import { planDepartureUnassign } from '../index';

// Odoo 20 source: odoo-old/addons/hr_fleet/models/hr_employee_departure.py
//   action_register :9-12, _unassign_company_car :14-53.
// Odoo case: odoo-old/addons/hr_fleet/tests/test_hr_fleet_driver.py
// (test_employee_departure_fleet: the car driver is unassigned after the
// employee's departure).

describe('planDepartureUnassign (_unassign_company_car, :14-53)', () => {
  const departureDate = '2026-01-15';
  const departures = [{ departureId: 1n, userPartnerId: 10n, workContactId: 11n, departureDate }];
  const vehicles = [
    {
      vehicleId: 1n,
      displayName: 'Audi A3',
      driverId: 11n,
      driverEmployeeId: 5n,
      driverEmployeeName: 'New Employee',
      futureDriverId: null,
      futureDriverEmployeeId: null,
      futureDriverEmployeeName: null,
    },
    {
      vehicleId: 2n,
      displayName: 'Audi A4',
      driverId: null,
      driverEmployeeId: null,
      driverEmployeeName: null,
      futureDriverId: 11n,
      futureDriverEmployeeId: 6n,
      futureDriverEmployeeName: 'Future Employee',
    },
    {
      vehicleId: 3n,
      displayName: 'Audi A5',
      driverId: 99n,
      driverEmployeeId: 7n,
      driverEmployeeName: 'Other Employee',
      futureDriverId: null,
      futureDriverEmployeeId: null,
      futureDriverEmployeeName: null,
    },
  ];

  test('open or future assignations of the employee partners are closed', () => {
    expect(
      planDepartureUnassign({
        departures,
        assignations: [
          { assignationLogId: 21n, driverId: 11n, dateEnd: null },
          { assignationLogId: 22n, driverId: 10n, dateEnd: '2026-02-01' },
          { assignationLogId: 23n, driverId: 11n, dateEnd: '2026-01-10' },
          { assignationLogId: 24n, driverId: 99n, dateEnd: null },
        ],
        vehicles,
      }).assignationEnds,
    ).toEqual([
      { assignationLogId: 21n, dateEnd: departureDate },
      { assignationLogId: 22n, dateEnd: departureDate },
    ]);
  });

  test('driven and future cars are freed with their chatter messages', () => {
    const plan = planDepartureUnassign({ departures, assignations: [], vehicles });
    expect(plan.freedVehicleIds).toEqual([1n]);
    expect(plan.freedFutureVehicleIds).toEqual([2n]);
    expect(plan.messages).toEqual([
      {
        vehicleId: 1n,
        recipient: 'driverEmployee',
        body: 'The vehicle Audi A3 has been freed',
      },
      {
        vehicleId: 1n,
        recipient: 'vehicle',
        body: 'The vehicle has been freed due to the end of collaboration with New Employee',
      },
      {
        vehicleId: 2n,
        recipient: 'futureDriverEmployee',
        body: 'Employee has been removed from Audi A4 future driver list',
      },
      {
        vehicleId: 2n,
        recipient: 'vehicle',
        body: 'The future driver has been removed due to the end of collaboration with Future Employee',
      },
    ]);
  });

  test('a car without driver employee only posts on the vehicle', () => {
    const plan = planDepartureUnassign({
      departures,
      assignations: [],
      vehicles: [{ ...vehicles[0], driverEmployeeId: null, driverEmployeeName: null }],
    });
    expect(plan.messages).toEqual([
      {
        vehicleId: 1n,
        recipient: 'vehicle',
        body: 'The vehicle has been freed due to the end of collaboration with False',
      },
    ]);
  });

  test('the later departure sees the date_end written by the earlier one', () => {
    // Odoo loops departures in recordset order and each search sees the
    // previous write: an earlier second departure re-closes the log.
    const plan = planDepartureUnassign({
      departures: [
        { departureId: 1n, userPartnerId: null, workContactId: 11n, departureDate: '2026-02-01' },
        { departureId: 2n, userPartnerId: null, workContactId: 11n, departureDate: '2026-01-15' },
      ],
      assignations: [{ assignationLogId: 21n, driverId: 11n, dateEnd: null }],
      vehicles: [],
    });
    expect(plan.assignationEnds).toEqual([{ assignationLogId: 21n, dateEnd: '2026-01-15' }]);
  });
});

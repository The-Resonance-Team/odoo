import { describe, expect, test } from 'bun:test';

import {
  countVehicleLogServices,
  formatLostVehiclesMessage,
  matchesServiceBillLine,
  planServiceBills,
  prepareFleetLogService,
  type ServiceBillLine,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_fleet/models/account_move.py
// (pinned 67611077d3ee). Odoo cases: addons/account_fleet/tests/
// test_fleet_vehicle_log_services.py creates a vendor bill with a vehicle
// line and checks the created service (test_service_bill_right_amount,
// test_service_bill_deletion, test_service_bill_change_vehicle) and that a
// posted bill's service amount is the line debit, not its subtotal
// (test_fleet_log_services_amount). The creates and writes are the ORM's.

const productLine = (overrides: Partial<ServiceBillLine> = {}): ServiceBillLine => ({
  lineId: 10n,
  moveId: 1n,
  moveType: 'in_invoice',
  displayType: 'product',
  vehicleId: 7n,
  hasVehicleLogServices: false,
  partnerId: 3n,
  name: 'Car repair',
  ...overrides,
});

describe('countVehicleLogServices (_compute_service_count, :14-17)', () => {
  test('counts the union of the services of every line', () => {
    expect(countVehicleLogServices([[1n, 2n], [3n]])).toBe(3);
  });

  test('a service reachable from two lines counts once', () => {
    expect(countVehicleLogServices([[1n, 2n], [2n]])).toBe(2);
  });

  test('no services count zero', () => {
    expect(countVehicleLogServices([])).toBe(0);
    expect(countVehicleLogServices([[], []])).toBe(0);
  });
});

describe('matchesServiceBillLine (_post line filter, :28-31)', () => {
  test('a product line of a vendor bill with a vehicle and no service matches', () => {
    expect(matchesServiceBillLine(productLine())).toBe(true);
  });

  test('a line without a vehicle does not match', () => {
    expect(matchesServiceBillLine(productLine({ vehicleId: null }))).toBe(false);
  });

  test('a line that already has a service does not match', () => {
    expect(matchesServiceBillLine(productLine({ hasVehicleLogServices: true }))).toBe(false);
  });

  test('a refund or a non-vendor-bill move does not match', () => {
    expect(matchesServiceBillLine(productLine({ moveType: 'in_refund' }))).toBe(false);
    expect(matchesServiceBillLine(productLine({ moveType: 'out_invoice' }))).toBe(false);
    expect(matchesServiceBillLine(productLine({ moveType: 'entry' }))).toBe(false);
  });

  test('a non-product line does not match', () => {
    expect(matchesServiceBillLine(productLine({ displayType: 'tax' }))).toBe(false);
    expect(matchesServiceBillLine(productLine({ displayType: 'payment_term' }))).toBe(false);
  });
});

describe('prepareFleetLogService (_prepare_fleet_log_service, :111-119)', () => {
  test('the service copies the type, vehicle, vendor, description and line', () => {
    expect(prepareFleetLogService(99n, productLine())).toEqual({
      serviceTypeId: 99n,
      vehicleId: 7n,
      vendorId: 3n,
      description: 'Car repair',
      accountMoveLineId: 10n,
    });
  });

  test('an unset partner or name stays null (Odoo False)', () => {
    expect(prepareFleetLogService(99n, productLine({ partnerId: null, name: null }))).toMatchObject(
      { vendorId: null, description: null },
    );
  });
});

describe('planServiceBills (_post, :19-39)', () => {
  test('one service per matching posted line', () => {
    const plan = planServiceBills({
      vendorBillServiceTypeId: 99n,
      lines: [
        productLine(),
        productLine({ lineId: 11n, vehicleId: null }),
        productLine({ lineId: 12n, hasVehicleLogServices: true }),
        productLine({ lineId: 13n }),
      ],
    });
    expect(plan.services.map((service) => service.accountMoveLineId)).toEqual([10n, 13n]);
  });

  test('without the vendor bill service type nothing is created', () => {
    const plan = planServiceBills({ vendorBillServiceTypeId: null, lines: [productLine()] });
    expect(plan.services).toEqual([]);
  });

  test('no lines plan no services', () => {
    expect(planServiceBills({ vendorBillServiceTypeId: 99n, lines: [] }).services).toEqual([]);
  });
});

describe('formatLostVehiclesMessage (:62-66)', () => {
  // babel's English standard list pattern; Odoo renders it through
  // format_list in the user language.
  test('the vehicle display names are listed', () => {
    expect(
      formatLostVehiclesMessage([
        { licensePlate: '1-ABC-123', hasModel: false },
        { licensePlate: '2-DEF-456', hasModel: false },
      ]),
    ).toBe(
      'Some vehicles could not be matched when updating the bill from the matched purchase order: 1-ABC-123 and 2-DEF-456',
    );
  });

  test('three vehicles use the serial comma', () => {
    expect(
      formatLostVehiclesMessage([
        { licensePlate: 'A', hasModel: false },
        { licensePlate: 'B', hasModel: false },
        { licensePlate: 'C', hasModel: false },
      ]),
    ).toContain('A, B, and C');
  });

  test('an unnamed vehicle uses the fleet display name', () => {
    expect(formatLostVehiclesMessage([{ hasModel: false }])).toContain('Unnamed Vehicle');
  });
});

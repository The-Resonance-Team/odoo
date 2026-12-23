import { describe, expect, test } from 'bun:test';

import { base, company, customer, shippingPartner, validate } from './validation-fixtures';

// Odoo 20 sources: l10n_ro_edi_stock/models/stock_picking.py:448-526.

describe('validate data: a complete document', () => {
  test('no errors', () => {
    expect(validate({})).toEqual([]);
  });

  test('a missing access token is reported first', () => {
    expect(validate({ company: { accessToken: false } })).toEqual([
      'Romanian access token not found. Please generate or fill it in the settings.',
    ]);
  });
});

describe('validate data: carrier partner fields (stock_picking.py:457-475)', () => {
  test('one missing field uses the singular message', () => {
    expect(validate({ transportPartner: { ...shippingPartner, city: false } })).toEqual([
      'The delivery carrier partner is missing the City field.',
    ]);
  });

  test('several missing fields are joined with commas', () => {
    expect(
      validate({ transportPartner: { ...shippingPartner, vat: '/', city: '', street: null } }),
    ).toEqual(['The delivery carrier partner is missing following fields: VAT, City, Street']);
  });

  test('a placeholder VAT is not a VAT', () => {
    expect(validate({ transportPartner: { ...shippingPartner, vat: 'na' } })).toEqual([
      'The delivery carrier partner is missing the VAT field.',
    ]);
  });
});

describe('validate data: operation fields (stock_picking.py:477-496)', () => {
  test('a missing operation type returns early', () => {
    expect(
      validate({
        operationType: false,
        operationScope: false,
        vehicleNumber: false,
        startLocType: false,
        endLocType: false,
      }),
    ).toEqual(['Operation type is missing.']);
  });

  test('a missing scope and vehicle', () => {
    expect(validate({ operationScope: false, vehicleNumber: false })).toEqual([
      'Operation scope is missing.',
      'Vehicle number is missing.',
    ]);
  });

  test('vehicle and trailer numbers must be unique', () => {
    expect(validate({ vehicleNumber: 'BN18CTL', trailer1Number: 'BN18CTL' })).toEqual([
      'Vehicle number and trailer number fields must be unique.',
    ]);
    expect(
      validate({ vehicleNumber: 'BN18CTL', trailer1Number: 'B865MHO', trailer2Number: 'AB12AAA' }),
    ).toEqual([]);
  });
});

describe('validate data: intrastat codes (stock_picking.py:498-510)', () => {
  test('one missing product', () => {
    expect(
      validate({
        hasIntrastatCodeField: true,
        moveLines: [{ productName: 'product_a', intrastatCode: false }],
      }),
    ).toEqual(['Product product_a is missing the intrastat code value.']);
  });

  test('several missing products keep first-seen order', () => {
    expect(
      validate({
        hasIntrastatCodeField: true,
        moveLines: [
          { productName: 'product_b', intrastatCode: false },
          { productName: 'product_a', intrastatCode: null },
          { productName: 'product_b', intrastatCode: false },
          { productName: 'product_c', intrastatCode: '12345678' },
        ],
      }),
    ).toEqual(['Products product_b, product_a are missing the intrastat code value.']);
  });

  test('the check is skipped without the field or for 60/70', () => {
    const lines = [{ productName: 'product_a', intrastatCode: false as const }];
    expect(validate({ hasIntrastatCodeField: false, moveLines: lines })).toEqual([]);
    expect(
      validate({ hasIntrastatCodeField: true, moveLines: lines, operationType: '60' }),
    ).toEqual([]);
    expect(
      validate({ hasIntrastatCodeField: true, moveLines: lines, operationType: '70' }),
    ).toEqual([]);
  });
});

describe('validate data: location types (stock_picking.py:512-526)', () => {
  test('both sides missing returns early', () => {
    expect(
      validate({
        startLocType: false,
        endLocType: false,
        pickingType: { code: 'outgoing', warehousePartner: { ...company, countryCode: 'DE' } },
      }),
    ).toEqual(["Both 'End' and 'Start Location Type' are missing"]);
  });

  test('only the start missing', () => {
    expect(validate({ startLocType: false })).toEqual(["'Start Location Type' is missing"]);
  });

  test('only the end missing returns early', () => {
    expect(
      validate({
        endLocType: false,
        endBcp: false,
      }),
    ).toEqual(["'End Location Type' is missing"]);
  });

  test('the shared fixture is a valid delivery', () => {
    expect(base.startLocType).toBe('location');
    expect(customer.countryCode).toBe('RO');
  });
});

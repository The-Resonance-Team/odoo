import { describe, expect, test } from 'bun:test';

import { validateFetchData } from '../index';
import type { PartnerRef } from '../index';
import { company, customer, validate } from './validation-fixtures';

// Odoo 20 sources: l10n_ro_edi_stock/models/stock_picking.py:528-600 and
// stock_picking_batch.py:190-212.

describe('validate data: location values (stock_picking.py:528-576)', () => {
  test('a missing border crossing point', () => {
    expect(validate({ startLocType: 'bcp', startBcp: false })).toEqual([
      "The border crossing point is missing under 'Start Location'",
    ]);
  });

  test('a missing customs office', () => {
    expect(validate({ endLocType: 'customs', endCustomsOffice: false })).toEqual([
      "The customs office is missing under 'End Location'",
    ]);
  });

  test('the route partner must be Romanian', () => {
    expect(validate({ partner: { ...customer, countryCode: 'DE' } })).toEqual([
      "Warehouse of 'End Location' should be in Romania",
    ]);
  });

  test('one missing address field', () => {
    expect(validate({ partner: { ...customer, stateCode: false } })).toEqual([
      "'End Location' is missing the State field.",
    ]);
  });

  test('several missing address fields use a Python list repr', () => {
    expect(validate({ partner: { ...customer, stateCode: false, city: false } })).toEqual([
      "'End Location' is missing following fields: ['State', 'City']",
    ]);
  });
});

describe('validate data: picking type partners (stock_picking.py:530-545)', () => {
  const vendor = (overrides: Partial<PartnerRef>): PartnerRef => ({
    name: 'RO Vendor',
    vat: 'RO1234567897',
    countryCode: 'RO',
    stateCode: 'CJ',
    city: 'Cluj-Napoca',
    street: 'Strada Republicii 10',
    zip: '400001',
    isCompany: true,
    ...overrides,
  });

  const dropship = (vendorPartner: PartnerRef, customerPartner: PartnerRef) => ({
    pickingType: { code: 'dropship', warehousePartner: company },
    partner: customerPartner,
    moves: [{ vendor: vendorPartner, partner: customerPartner }],
  });

  test('a foreign vendor with a B2B customer is refused', () => {
    const foreign = vendor({ name: 'Foreign Vendor', countryCode: 'DE' });
    expect(validate(dropship(foreign, { ...customer, isCompany: true }))).toEqual([
      "Warehouse of 'Start Location' should be in Romania",
      'Declaration in the name of other registered Romanian B2B Customers is not supported. RO Customer must declare the eTransport itself.',
    ]);
  });

  test('a domestic vendor with a B2B customer is refused', () => {
    expect(validate(dropship(vendor({}), { ...customer, isCompany: true }))).toEqual([
      'Declaration on behalf of the supplier is not required for domestic dropshipping. RO Vendor, as the supplier, must handle the eTransport declaration.',
    ]);
  });

  test('a B2C customer needs no declaration error', () => {
    expect(validate(dropship(vendor({}), { ...customer, isCompany: false }))).toEqual([]);
  });

  test('an unknown picking type is reported once per route side', () => {
    expect(validate({ pickingType: { code: 'merge', warehousePartner: company } })).toEqual([
      'Invalid picking type merge',
      'Invalid picking type merge',
    ]);
  });

  test('incoming starts at the partner and ends at the warehouse', () => {
    expect(
      validate({
        pickingType: { code: 'incoming', warehousePartner: company },
        startLocType: 'location',
        endLocType: 'location',
      }),
    ).toEqual([]);
    expect(
      validate({
        pickingType: { code: 'incoming', warehousePartner: company },
        partner: { ...customer, countryCode: 'DE' },
      }),
    ).toEqual(["Warehouse of 'Start Location' should be in Romania"]);
  });
});

describe('fetch validation (stock_picking.py:578-600)', () => {
  test('a missing token returns only that error', () => {
    expect(
      validateFetchData({
        hasAccessToken: false,
        stockState: 'stock_validated',
        hasValidatedDocument: true,
      }),
    ).toEqual(['Romanian access token not found. Please generate or fill it in the settings.']);
  });

  test('a failed document explains whether it was ever sent', () => {
    expect(
      validateFetchData({
        hasAccessToken: true,
        stockState: 'stock_sending_failed',
        hasValidatedDocument: false,
      }),
    ).toEqual(['This document has not been successfully sent yet because it contains errors.']);
    expect(
      validateFetchData({
        hasAccessToken: true,
        stockState: 'stock_sending_failed',
        hasValidatedDocument: true,
      }),
    ).toEqual(['This document has not been corrected yet because it contains errors.']);
  });

  test('a validated document is refused and a sent one is fetched', () => {
    expect(
      validateFetchData({
        hasAccessToken: true,
        stockState: 'stock_validated',
        hasValidatedDocument: true,
      }),
    ).toEqual(['This document has already been successfully sent to anaf.']);
    expect(
      validateFetchData({
        hasAccessToken: true,
        stockState: 'stock_sent',
        hasValidatedDocument: false,
      }),
    ).toEqual([]);
  });
});

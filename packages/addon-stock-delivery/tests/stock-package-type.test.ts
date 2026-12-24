import { describe, expect, test } from 'bun:test';

import { computeShipperPackageCode, splitPackagesByCarrier } from '../index';

// Odoo 20 source: odoo-old/addons/stock_delivery/models/stock_package_type.py
// (pinned 67611077d3ee), lines cited per describe.

describe('computeShipperPackageCode (_onchange_carrier_type, :12-18)', () => {
  test('a matching carrier provides the default custom package code', () => {
    expect(
      computeShipperPackageCode({ matchingCarrierFound: true, defaultCustomPackageCode: 'DHL' }),
    ).toBe('DHL');
  });

  test('without a carrier it is unset', () => {
    // :17-18 else False
    expect(
      computeShipperPackageCode({ matchingCarrierFound: false, defaultCustomPackageCode: 'DHL' }),
    ).toBeNull();
    expect(
      computeShipperPackageCode({ matchingCarrierFound: true, defaultCustomPackageCode: null }),
    ).toBeNull();
  });
});

describe('splitPackagesByCarrier (_compute_length_uom_name, :20-30)', () => {
  test('packages with a carrier integration get an empty label', () => {
    // :23-25 carrier type set and not none
    expect(splitPackagesByCarrier(['none', 'fixed', null, ''])).toEqual({
      withCarrier: [1],
      withoutCarrier: [0, 2, 3],
    });
  });
});

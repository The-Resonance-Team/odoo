import { describe, expect, test } from 'bun:test';

import { planLotPartnerLinks, selectLotPartner } from '../index';

// Odoo 20 source: odoo-old/addons/stock_dropshipping/models/stock_move_line.py
//   _get_lot_partner :7-12, _action_done :14-20.

describe('selectLotPartner (_get_lot_partner, :7-12)', () => {
  const base = {
    isDropship: true,
    purchaseDestAddressId: 5n,
    salePartnerShippingId: 6n,
    superPartnerId: 7n,
  };

  test('the purchase destination address wins', () => {
    // :10 picking.purchase_id.dest_address_id or ...
    expect(selectLotPartner(base)).toBe(5n);
  });

  test('the sale shipping partner is the fallback', () => {
    expect(selectLotPartner({ ...base, purchaseDestAddressId: null })).toBe(6n);
  });

  test('without either the base partner is used', () => {
    expect(
      selectLotPartner({ ...base, purchaseDestAddressId: null, salePartnerShippingId: null }),
    ).toBe(7n);
  });

  test('a non-dropship line keeps the base partner', () => {
    expect(selectLotPartner({ ...base, isDropship: false })).toBe(7n);
  });
});

describe('planLotPartnerLinks (_action_done, :14-20)', () => {
  test('dropship lines with a partner link it to their lot', () => {
    // Odoo test_dropshipped_lot_last_delivery checks the lot partner is the
    // customer after the dropship delivery is validated.
    expect(planLotPartnerLinks([{ isDropship: true, lotId: 1n, partnerId: 2n }])).toEqual([
      { lotId: 1n, partnerId: 2n },
    ]);
  });

  test('non-dropship lines are not linked', () => {
    expect(planLotPartnerLinks([{ isDropship: false, lotId: 1n, partnerId: 2n }])).toEqual([]);
  });

  test('a line without lot or without partner plans nothing', () => {
    expect(
      planLotPartnerLinks([
        { isDropship: true, lotId: null, partnerId: 2n },
        { isDropship: true, lotId: 1n, partnerId: null },
      ]),
    ).toEqual([]);
  });

  test('links keep the line order', () => {
    expect(
      planLotPartnerLinks([
        { isDropship: true, lotId: 3n, partnerId: 4n },
        { isDropship: true, lotId: 1n, partnerId: 2n },
      ]),
    ).toEqual([
      { lotId: 3n, partnerId: 4n },
      { lotId: 1n, partnerId: 2n },
    ]);
  });
});

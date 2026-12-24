// Odoo 20 source: odoo-old/addons/sale_purchase_stock/models/stock_move.py
// (:9-15) and stock/models/stock_move.py _get_lang (:2570-2572).
import { describe, expect, test } from 'bun:test';

import { planMoveDescription } from '../index';

const base = {
  hasPurchaseLine: true,
  hasDestAddress: true,
  destAddressLang: 'fr_FR',
  userLang: 'en_US',
  pickingPartnerLang: null,
  movePartnerLang: null,
};

describe('planMoveDescription (_get_description, stock_move.py:9-15)', () => {
  test('a dropshipping move describes the product in the destination language', () => {
    expect(planMoveDescription(base)).toEqual({
      useProductDescription: true,
      lang: 'fr_FR',
    });
  });

  test('without a destination language the user language is used', () => {
    expect(planMoveDescription({ ...base, destAddressLang: null })).toEqual({
      useProductDescription: true,
      lang: 'en_US',
    });
  });

  test('without a destination address the purchase description is kept', () => {
    expect(planMoveDescription({ ...base, hasDestAddress: false })).toEqual({
      useProductDescription: false,
      lang: 'en_US',
    });
  });

  test('without a purchase line the super description is kept', () => {
    expect(planMoveDescription({ ...base, hasPurchaseLine: false })).toEqual({
      useProductDescription: false,
      lang: 'en_US',
    });
  });

  test('the super language prefers the picking partner, then the move partner', () => {
    expect(
      planMoveDescription({
        ...base,
        hasDestAddress: false,
        pickingPartnerLang: 'nl_NL',
        movePartnerLang: 'de_DE',
      }).lang,
    ).toBe('nl_NL');
    expect(
      planMoveDescription({ ...base, hasDestAddress: false, movePartnerLang: 'de_DE' }).lang,
    ).toBe('de_DE');
  });
});

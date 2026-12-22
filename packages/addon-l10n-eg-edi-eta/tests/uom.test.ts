import { describe, expect, test } from 'bun:test';

import {
  convertUomQuantity,
  etaWeightUnitType,
  weightUomFromConfigParam,
} from '@odoo/addon-l10n-eg-edi-eta';

// Ported from odoo-old/addons/uom/models/uom_uom.py:142-172 and
// odoo-old/addons/product/models/product_template.py:575-585
// (Odoo 20 @ 67611077d3ee).
describe('convertUomQuantity (uom_uom.py:142-172, round=False)', () => {
  const metre = { id: 1, factor: 1 };
  const centimetre = { id: 2, factor: 0.01 };

  test('converts by factor', () => {
    expect(convertUomQuantity(1, metre, centimetre)).toBeCloseTo(100, 10);
    expect(convertUomQuantity(5, centimetre, metre)).toBeCloseTo(0.05, 10);
  });

  test('the same unit, a missing unit and a zero quantity short-circuit', () => {
    expect(convertUomQuantity(5, metre, metre)).toBe(5);
    expect(convertUomQuantity(5, null, metre)).toBe(5);
    expect(convertUomQuantity(5, metre, null)).toBe(5);
    expect(convertUomQuantity(0, metre, centimetre)).toBe(0);
  });
});

describe('weight unit (product_template.py:575-585, account_move.py:645-649)', () => {
  test('the config parameter selects pounds only when it is 1', () => {
    expect(weightUomFromConfigParam('1')).toBe('lb');
    expect(weightUomFromConfigParam('0')).toBe('kg');
    expect(weightUomFromConfigParam(null)).toBe('kg');
    expect(weightUomFromConfigParam(undefined)).toBe('kg');
  });

  test('the ETA weight unit type', () => {
    expect(etaWeightUnitType('kg')).toBe('KGM');
    expect(etaWeightUnitType('lb')).toBe('LB');
  });
});

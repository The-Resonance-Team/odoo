import { describe, expect, test } from 'bun:test';

import {
  fbrCustomerStatusLabel,
  fbrUomLabel,
  jsonFloatRound,
  rateTag,
  saleTypeLabel,
} from '@odoo/addon-l10n-pk-edi';

// odoo/tools/float_utils.py:369-397 and the selection lookups of
// account_move.py:245, :251-253 and :314 (Odoo 20 @ 67611077d3ee).

describe('jsonFloatRound (float_utils.py:369-397)', () => {
  test('HALF-UP at the requested digits', () => {
    expect(jsonFloatRound(118, 2)).toBe(118);
    expect(jsonFloatRound(118.005, 2)).toBe(118.01);
    expect(jsonFloatRound(1.23456, 4)).toBe(1.2346);
    expect(jsonFloatRound(1.005, 2)).toBe(1.01);
    expect(jsonFloatRound(-1.005, 2)).toBe(-1.01);
    expect(jsonFloatRound(0, 2)).toBe(0);
  });
});

describe('rateTag (account_move.py:219-220)', () => {
  test('integral rates print without decimals', () => {
    expect(rateTag(18)).toBe('18%');
    expect(rateTag(0)).toBe('0%');
    expect(rateTag(5.5)).toBe('5.5%');
    expect(rateTag(17.25)).toBe('17.25%');
  });
});

describe('selection labels', () => {
  test('sale type: the English label or the short default', () => {
    expect(saleTypeLabel('75')).toBe('Goods at standard rate (default)');
    expect(saleTypeLabel('23')).toBe('3rd Schedule Goods');
    expect(saleTypeLabel('unknown')).toBe('Goods at standard rate');
    expect(saleTypeLabel(false)).toBe('Goods at standard rate');
  });

  test('UoM: unknown and unset fall back to Others', () => {
    expect(fbrUomLabel('69')).toBe('Numbers, pieces, units');
    expect(fbrUomLabel('57')).toBe('Dozen');
    expect(fbrUomLabel(null)).toBe('Others');
    expect(fbrUomLabel('999')).toBe('Others');
  });

  test('buyer registration: unknown and unset fall back to Unregistered', () => {
    expect(fbrCustomerStatusLabel('registered')).toBe('Registered');
    expect(fbrCustomerStatusLabel('unregistered')).toBe('Unregistered');
    expect(fbrCustomerStatusLabel('not_checked')).toBe('Not Checked');
    expect(fbrCustomerStatusLabel(null)).toBe('Unregistered');
    expect(fbrCustomerStatusLabel('other')).toBe('Unregistered');
  });
});

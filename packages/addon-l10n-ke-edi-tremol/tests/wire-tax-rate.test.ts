import { describe, expect, test } from 'bun:test';

import { L10N_KE_WIRE_TAX_RATE, wireTaxRate } from '@odoo/addon-l10n-ke-edi-tremol';

// Ported from l10n_ke_edi_tremol/models/account_move.py:13-26 and
// tests/test_move_export.py::test_export_wire_tax_rate_remap.

describe('L10N_KE_WIRE_TAX_RATE (account_move.py:20-26)', () => {
  test('maps every stored tax_rate to the KRA VAT class byte', () => {
    expect(Object.entries(L10N_KE_WIRE_TAX_RATE).sort()).toEqual([
      ['A', 'B'],
      ['B', 'E'],
      ['C', 'C'],
      ['D', 'D'],
      ['E', 'A'],
    ]);
  });

  test('wireTaxRate remaps and defaults to A', () => {
    expect(wireTaxRate('E')).toBe('A'); // Exempted -> wire A
    expect(wireTaxRate('B')).toBe('E'); // 8% -> wire E
    expect(wireTaxRate('C')).toBe('C'); // Zero rated
    expect(wireTaxRate('A')).toBe('B'); // 16% -> wire B
    expect(wireTaxRate('D')).toBe('D'); // Special category
    expect(wireTaxRate(null)).toBe('A'); // no item code -> historical default
    expect(wireTaxRate('unknown')).toBe('A');
  });
});

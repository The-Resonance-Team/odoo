import { describe, expect, test } from 'bun:test';

import { MEASUREMENT_UNIT_SELECTION, measurementUnit } from '@odoo/addon-l10n-gr-edi-delivery-note';

// Ported from odoo-old/addons/l10n_gr_edi_delivery_note/models/stock_move.py
// (Odoo 20). The UoM names are the English ones Odoo reads with
// with_context(lang='en_US'); the Odoo test only exercises them through real
// UoM records (tests/test_mydata_delivery_note.py, test_l10n_gr_edi_matching_uom).

describe('MEASUREMENT_UNIT_SELECTION (stock_move.py:4-11)', () => {
  test('is the Odoo selection, in order', () => {
    expect(MEASUREMENT_UNIT_SELECTION).toEqual([
      ['1', 'Units'],
      ['2', 'kg'],
      ['3', 'L'],
      ['4', 'm'],
      ['5', 'm²'],
      ['6', 'm³'],
    ]);
  });
});

describe('measurementUnit (stock_move.py:24-31)', () => {
  test('maps every Odoo UoM name to its myDATA code', () => {
    const countryCode = 'GR';
    expect(measurementUnit({ uomName: 'Units', countryCode })).toBe('1');
    expect(measurementUnit({ uomName: 'kg', countryCode })).toBe('2');
    expect(measurementUnit({ uomName: 'L', countryCode })).toBe('3');
    expect(measurementUnit({ uomName: 'm', countryCode })).toBe('4');
    expect(measurementUnit({ uomName: 'm²', countryCode })).toBe('5');
    expect(measurementUnit({ uomName: 'm³', countryCode })).toBe('6');
  });

  test('the ton UoM is not valid for myDATA (Odoo test)', () => {
    expect(measurementUnit({ uomName: 't', countryCode: 'GR' })).toBeNull();
  });

  test('a non-Greek company clears the unit', () => {
    expect(measurementUnit({ uomName: 'Units', countryCode: 'FR' })).toBeNull();
    expect(measurementUnit({ uomName: 'kg', countryCode: null })).toBeNull();
  });

  test('a move without UoM clears the unit', () => {
    expect(measurementUnit({ uomName: null, countryCode: 'GR' })).toBeNull();
    expect(measurementUnit({ uomName: undefined, countryCode: 'GR' })).toBeNull();
  });

  test('the name must match exactly', () => {
    expect(measurementUnit({ uomName: 'units', countryCode: 'GR' })).toBeNull();
    expect(measurementUnit({ uomName: 'Kilograms', countryCode: 'GR' })).toBeNull();
  });
});

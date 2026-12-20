import { describe, expect, test } from 'bun:test';

import {
  ZIP_RANGE_FORMAT,
  checkZipRange,
  citiesFieldsToFetch,
  frontendWritableFields,
  frontendZipRanges,
  journalDisplayName,
  localizationUseDocuments,
  mandatoryAddressFields,
  portalAdditionalIdentifiersWhitelist,
  zipInRanges,
} from '@odoo/addon-l10n-br';

// Mirrors odoo-old/addons/l10n_br/models/res_partner.py, res_country.py,
// res_company.py, l10n_br_zip_range.py, res_city.py, account_journal.py and
// static/src/interactions/address.js.
describe('address helpers', () => {
  test('cities fields add the BR zip ranges only for Brazil', () => {
    expect(citiesFieldsToFetch('BR', ['name', 'state_id'])).toEqual([
      'name',
      'state_id',
      'l10n_br_zip_ranges',
    ]);
    expect(citiesFieldsToFetch('AR', ['name'])).toEqual(['name']);
  });

  test('portal whitelist adds BR_CN only for a BR company and BR country', () => {
    const base = new Set(['AR_CUIT']);
    expect([...portalAdditionalIdentifiersWhitelist(base, 'BR', 'BR')]).toEqual([
      'AR_CUIT',
      'BR_CN',
    ]);
    expect([...portalAdditionalIdentifiersWhitelist(base, 'US', 'BR')]).toEqual(['AR_CUIT']);
    expect([...portalAdditionalIdentifiersWhitelist(base, 'BR', 'AR')]).toEqual(['AR_CUIT']);
    expect(base.has('BR_CN')).toBe(false);
  });

  test('frontend writable fields add the split street', () => {
    expect([...frontendWritableFields(new Set(['name']))].sort()).toEqual([
      'name',
      'street_name',
      'street_number',
      'street_number2',
    ]);
  });

  test('BR mandatory fields replace street with the split street', () => {
    expect([...mandatoryAddressFields('BR', new Set(['street', 'city']))].sort()).toEqual([
      'city',
      'street2',
      'street_name',
      'street_number',
    ]);
    expect([...mandatoryAddressFields('US', new Set(['street', 'city']))].sort()).toEqual([
      'city',
      'street',
    ]);
    expect(() => mandatoryAddressFields('BR', new Set(['city']))).toThrow(
      "'street' is not a mandatory address field",
    );
  });

  test('localization documents decision', () => {
    expect(localizationUseDocuments('br', null, false)).toBe(true);
    expect(localizationUseDocuments('us', 'BR', false)).toBe(true);
    expect(localizationUseDocuments('us', 'US', true)).toBe(true);
    expect(localizationUseDocuments('us', 'US', false)).toBe(false);
  });
});

describe('zip ranges', () => {
  test("format is Odoo's five digits, dash, three digits", () => {
    expect(ZIP_RANGE_FORMAT.test('01000-001')).toBe(true);
    expect(ZIP_RANGE_FORMAT.test('01000001')).toBe(false);
  });

  test('checkZipRange mirrors _check_range', () => {
    expect(checkZipRange('01000-001', '05999-999')).toBeNull();
    expect(checkZipRange('01000001', '05999-999')).toBe(
      'Invalid zip range format: 01000001 05999-999. It should follow this format: 01000-001',
    );
    expect(checkZipRange('08000-000', '05999-999')).toBe(
      'Start should be less than end: 08000-000 05999-999',
    );
    expect(checkZipRange('05999-999', '05999-999')).toBe(
      'Start should be less than end: 05999-999 05999-999',
    );
  });

  test('frontend ranges are space separated bracket groups', () => {
    expect(
      frontendZipRanges([
        { start: '01000-001', end: '05999-999' },
        { start: '08000-000', end: '08499-999' },
      ]),
    ).toBe('[01000-001 05999-999] [08000-000 08499-999]');
    expect(frontendZipRanges([])).toBe('');
  });

  test('zipInRanges pads to five characters and compares lexicographically', () => {
    const ranges = [
      { start: '01000-001', end: '05999-999' },
      { start: '08000-000', end: '08499-999' },
    ];
    expect(zipInRanges('01000-001', ranges)).toBe(0);
    expect(zipInRanges('08200-123', ranges)).toBe(1);
    expect(zipInRanges('07000-000', ranges)).toBeNull();
    // padEnd(5, '0'): "01" becomes "01000", a prefix of "01000-001" so below the range.
    expect(zipInRanges('01', ranges)).toBeNull();
    expect(zipInRanges('08200', ranges)).toBe(1);
  });
});

describe('journal display name', () => {
  test('a series prefixes the display name', () => {
    expect(journalDisplayName('1', 'Invoice Journal')).toBe('1-Invoice Journal');
    expect(journalDisplayName('', 'Invoice Journal')).toBe('Invoice Journal');
    expect(journalDisplayName(null, 'Invoice Journal')).toBe('Invoice Journal');
  });
});

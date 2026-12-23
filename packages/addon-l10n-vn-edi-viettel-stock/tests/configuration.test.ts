import { describe, expect, test } from 'bun:test';

import { checkConfiguration, type ConfigurationInput } from '../index';

// Odoo source: odoo-old/addons/l10n_vn_edi_viettel_stock/models/stock_picking.py
// (_l10n_vn_edi_check_configuration :177-192) and its tests
// test_check_configuration_errors / test_check_configuration_valid.

const valid: ConfigurationInput = {
  companyDisplayName: 'VN Test Company',
  hasCredentials: true,
  hasVat: true,
  symbol: { templateCode: '1/001' },
  street: '3 Alley 45 Phan Dinh Phung',
  hasCountry: true,
};

describe('checkConfiguration', () => {
  test('a fully configured picking has no error', () => {
    expect(checkConfiguration(valid)).toEqual([]);
  });

  test('missing credentials', () => {
    expect(checkConfiguration({ ...valid, hasCredentials: false })).toEqual([
      'SInvoice credentials are missing on company VN Test Company.',
    ]);
  });

  test('missing VAT', () => {
    expect(checkConfiguration({ ...valid, hasVat: false })).toEqual([
      'VAT number is missing on company VN Test Company.',
    ]);
  });

  test('missing symbol skips the template check', () => {
    expect(checkConfiguration({ ...valid, symbol: null })).toEqual([
      'The transfer note symbol must be provided. Set it on the warehouse or in the Inventory settings.',
    ]);
  });

  test('symbol without template code', () => {
    expect(checkConfiguration({ ...valid, symbol: { templateCode: null } })).toEqual([
      "The symbol's template code must be provided.",
    ]);
  });

  test('missing street or country', () => {
    const message = 'The street and country of company VN Test Company must be provided.';
    expect(checkConfiguration({ ...valid, street: null })).toEqual([message]);
    expect(checkConfiguration({ ...valid, hasCountry: false })).toEqual([message]);
  });

  test('every error accumulates in Odoo order', () => {
    expect(
      checkConfiguration({
        companyDisplayName: 'VN Test Company',
        hasCredentials: false,
        hasVat: false,
        symbol: null,
        street: null,
        hasCountry: false,
      }),
    ).toEqual([
      'SInvoice credentials are missing on company VN Test Company.',
      'VAT number is missing on company VN Test Company.',
      'The transfer note symbol must be provided. Set it on the warehouse or in the Inventory settings.',
      'The street and country of company VN Test Company must be provided.',
    ]);
  });
});

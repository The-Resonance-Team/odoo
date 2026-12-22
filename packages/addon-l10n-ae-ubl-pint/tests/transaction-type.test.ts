import { describe, expect, test } from 'bun:test';

import {
  computeAeTransactionTypeCodes,
  getAeFlagsCode,
  getAeTransactionTypeCodes,
  hasAeTransactionType,
} from '@odoo/addon-l10n-ae-ubl-pint';

// Ported from odoo-old/addons/l10n_ae_ubl_pint/models/l10n_ae_transaction_type.py
// (Odoo 20 @ 67611077d3ee).

describe('transaction type flags (l10n_ae_transaction_type.py:34-49)', () => {
  test('no type gives false, not 00000000', () => {
    expect(getAeFlagsCode([])).toBe(false);
  });

  test('one type is its own flag position', () => {
    expect(getAeFlagsCode(['00000001'])).toBe('00000001');
    expect(getAeFlagsCode(['10000000'])).toBe('10000000');
    expect(getAeFlagsCode(['00010000'])).toBe('00010000');
  });

  test('several types combine with a bitwise or', () => {
    expect(getAeFlagsCode(['10000000', '00000001'])).toBe('10000001');
    expect(getAeFlagsCode(['00000100', '00000010'])).toBe('00000110');
    expect(getAeFlagsCode(['01000000', '00000001', '00001000'])).toBe('01001001');
  });

  test('all eight types', () => {
    expect(
      getAeFlagsCode([
        '10000000',
        '01000000',
        '00100000',
        '00010000',
        '00001000',
        '00000100',
        '00000010',
        '00000001',
      ]),
    ).toBe('11111111');
  });

  test('a flag string decodes to its type codes', () => {
    // The codes the export tests read back: e-commerce 00000010 (test_export_pint_ae.py
    // test_export_supply_through_e_commerce), exports 00000001 (test_export_exports).
    expect(getAeTransactionTypeCodes('00000011')).toEqual(['00000010', '00000001']);
    expect(getAeTransactionTypeCodes('10000000')).toEqual(['10000000']);
    expect(getAeTransactionTypeCodes('00000000')).toEqual([]);
  });

  test('encode and decode mirror each other', () => {
    const codes = ['01000000', '00000001'];
    expect(getAeTransactionTypeCodes(getAeFlagsCode(codes) as string).sort()).toEqual(
      [...codes].sort(),
    );
  });

  test('hasAeTransactionType checks membership', () => {
    expect(hasAeTransactionType(['01000000'], '01000000')).toBe(true);
    expect(hasAeTransactionType(['01000000'], '00000001')).toBe(false);
    expect(hasAeTransactionType([], '01000000')).toBe(false);
    expect(hasAeTransactionType(null, '01000000')).toBe(false);
  });
});

describe('transaction type compute (account_move.py:62-79)', () => {
  const base = {
    codes: [] as string[],
    exportsCode: '00000001',
    countryCode: 'AE',
    state: 'draft',
    moveType: 'out_invoice',
    isForeignFiscalPosition: false,
  };

  test('a foreign fiscal position adds Exports', () => {
    expect(computeAeTransactionTypeCodes({ ...base, isForeignFiscalPosition: true })).toEqual([
      '00000001',
    ]);
  });

  test('an AE or absent fiscal position removes Exports', () => {
    expect(computeAeTransactionTypeCodes({ ...base, codes: ['00000001', '00000100'] })).toEqual([
      '00000100',
    ]);
  });

  test('a posted move keeps its codes', () => {
    expect(
      computeAeTransactionTypeCodes({
        ...base,
        codes: ['00000001'],
        state: 'posted',
        isForeignFiscalPosition: false,
      }),
    ).toEqual(['00000001']);
  });

  test('a non-AE move keeps its codes', () => {
    expect(
      computeAeTransactionTypeCodes({
        ...base,
        codes: ['00000001'],
        countryCode: 'SA',
        isForeignFiscalPosition: false,
      }),
    ).toEqual(['00000001']);
  });

  test('a purchase move keeps its codes', () => {
    expect(
      computeAeTransactionTypeCodes({
        ...base,
        codes: ['00000001'],
        moveType: 'in_invoice',
        isForeignFiscalPosition: false,
      }),
    ).toEqual(['00000001']);
  });

  test('a missing exports record keeps its codes', () => {
    expect(
      computeAeTransactionTypeCodes({
        ...base,
        codes: ['00000001'],
        exportsCode: null,
        isForeignFiscalPosition: false,
      }),
    ).toEqual(['00000001']);
  });

  test('the result is ordered like _order = code desc', () => {
    expect(
      computeAeTransactionTypeCodes({
        ...base,
        codes: ['00000010', '00000100'],
        isForeignFiscalPosition: true,
      }),
    ).toEqual(['00000100', '00000010', '00000001']);
  });
});

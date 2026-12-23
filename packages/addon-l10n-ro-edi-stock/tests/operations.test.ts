import { describe, expect, test } from 'bun:test';

import {
  OPERATION_SCOPES,
  OPERATION_TYPE_TO_ALLOWED_SCOPE_CODES,
  availableLocationTypes,
  availableOperationScopes,
  defaultLocationTypes,
  resetVariableSelectionFields,
} from '../index';
import type { OperationTypeCode } from '../index';

// Odoo 20 sources: l10n_ro_edi_stock/models/stock_picking.py:309-352 and
// stock_picking_batch.py:74-117.

describe('available operation scopes (stock_picking.py:338-346)', () => {
  test('no operation type allows every scope in order', () => {
    expect(availableOperationScopes(false)).toBe(OPERATION_SCOPES.map(([code]) => code).join(','));
    expect(availableOperationScopes(null)).toBe(availableOperationScopes(undefined));
  });

  test('a mapped type narrows to its scopes', () => {
    expect(availableOperationScopes('10')).toBe(
      OPERATION_TYPE_TO_ALLOWED_SCOPE_CODES['10']!.join(','),
    );
    expect(availableOperationScopes('20')).toBe('101,301,703,801,802,9901');
    expect(availableOperationScopes('30')).toBe('101,704,705,9901');
  });

  test('an unmapped type allows only 9999', () => {
    expect(availableOperationScopes('40')).toBe('9999');
    expect(availableOperationScopes('50')).toBe('9999');
  });
});

describe('available location types (stock_picking.py:937-947)', () => {
  test('customs offices need the import/export code of the side', () => {
    expect(availableLocationTypes('40', 'start')).toBe('location,bcp,customs');
    expect(availableLocationTypes('50', 'end')).toBe('location,bcp,customs');
    expect(availableLocationTypes('40', 'end')).toBe('location');
    expect(availableLocationTypes('50', 'start')).toBe('location');
  });

  test('border crossing points need a listed type for the side', () => {
    expect(availableLocationTypes('10', 'start')).toBe('location,bcp');
    expect(availableLocationTypes('60', 'start')).toBe('location,bcp');
    expect(availableLocationTypes('10', 'end')).toBe('location,bcp');
    expect(availableLocationTypes('70', 'end')).toBe('location,bcp');
    expect(availableLocationTypes('20', 'start')).toBe('location');
    expect(availableLocationTypes('30', 'end')).toBe('location');
  });

  test('the warehouse location is always available', () => {
    expect(availableLocationTypes(false, 'start')).toBe('location');
    expect(availableLocationTypes('30', 'start')).toBe('location');
  });
});

describe('default location types (stock_picking.py:321-336)', () => {
  test('a Romanian fiscal company defaults empty sides to location', () => {
    expect(defaultLocationTypes({ companyFiscalCountryCode: 'RO' })).toEqual({
      start: 'location',
      end: 'location',
    });
    expect(
      defaultLocationTypes({
        companyFiscalCountryCode: 'RO',
        startLocType: 'bcp',
        endLocType: false,
      }),
    ).toEqual({ start: 'bcp', end: 'location' });
  });

  test('any other fiscal country clears both sides', () => {
    expect(
      defaultLocationTypes({
        companyFiscalCountryCode: 'VN',
        startLocType: 'bcp',
        endLocType: 'customs',
      }),
    ).toEqual({ start: false, end: false });
  });
});

describe('operation type onchange (stock_picking.py:309-319)', () => {
  test('clears the scope and resets both sides to location', () => {
    expect(resetVariableSelectionFields()).toEqual({
      operationScope: false,
      startLocType: 'location',
      endLocType: 'location',
    });
  });
});

describe('operation code types', () => {
  test('the selection keeps Odoo codes as strings', () => {
    const code: OperationTypeCode = '10';
    expect(code).toBe('10');
    expect(OPERATION_SCOPES).toHaveLength(16);
  });
});

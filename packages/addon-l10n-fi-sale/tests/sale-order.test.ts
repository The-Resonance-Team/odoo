import { describe, expect, test } from 'bun:test';

import { applyReferenceOnWrite } from '../index';

// Pure part of SaleOrder.write (l10n_fi_sale/models/sale.py:9-15).

describe('applyReferenceOnWrite', () => {
  test('computes a truthy reference (sale.py:12-14)', () => {
    expect(applyReferenceOnWrite({ reference: 'INV123' })).toEqual({ reference: '1232' });
    expect(applyReferenceOnWrite({ reference: '0' })).toEqual({ reference: '1106' });
  });

  test('leaves a falsy reference untouched (sale.py:12-13)', () => {
    expect(applyReferenceOnWrite({ reference: '' })).toEqual({ reference: '' });
    expect(applyReferenceOnWrite({ reference: false })).toEqual({ reference: false });
    expect(applyReferenceOnWrite({ reference: null })).toEqual({ reference: null });
    expect(applyReferenceOnWrite({})).toEqual({});
  });

  test('keeps the other written fields', () => {
    expect(applyReferenceOnWrite({ client_order_ref: 'A-1', reference: '132' })).toEqual({
      client_order_ref: 'A-1',
      reference: '1326',
    });
  });

  test('returns a copy and does not mutate its input', () => {
    const values = { reference: '132' };
    const written = applyReferenceOnWrite(values);
    expect(values.reference).toBe('132');
    expect(written).not.toBe(values);
  });

  test('rejects a reference without digits', () => {
    expect(() => applyReferenceOnWrite({ reference: 'QWERTY' })).toThrow(
      'Reference must contain numeric characters',
    );
  });
});

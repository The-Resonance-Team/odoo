import { describe, expect, test } from 'bun:test';

import { posOrderInvoiceType } from '@odoo/addon-l10n-es-pos';

describe('posOrderInvoiceType (account_move.py:8-17)', () => {
  const base = {
    fromPosOrder: true,
    moveType: 'out_invoice',
    isSimplified: true,
    currentType: 'F1',
  };

  test('a simplified POS invoice is F2', () => {
    expect(posOrderInvoiceType(base)).toBe('F2');
  });

  test('a regular POS invoice is F1', () => {
    expect(posOrderInvoiceType({ ...base, isSimplified: false })).toBe('F1');
  });

  test('vendor bills use the same F2/F1 split', () => {
    expect(posOrderInvoiceType({ ...base, moveType: 'in_invoice' })).toBe('F2');
    expect(posOrderInvoiceType({ ...base, moveType: 'in_invoice', isSimplified: false })).toBe(
      'F1',
    );
  });

  test('a simplified POS refund is R5', () => {
    expect(posOrderInvoiceType({ ...base, moveType: 'out_refund', currentType: 'R4' })).toBe('R5');
  });

  test('a regular POS refund is R4', () => {
    expect(
      posOrderInvoiceType({
        ...base,
        moveType: 'in_refund',
        isSimplified: false,
        currentType: 'R5',
      }),
    ).toBe('R4');
  });

  test('a move without POS orders keeps the l10n_es value', () => {
    expect(posOrderInvoiceType({ ...base, fromPosOrder: false })).toBe('F1');
    expect(
      posOrderInvoiceType({ ...base, fromPosOrder: false, isSimplified: false, currentType: 'F2' }),
    ).toBe('F2');
  });

  test('other move types keep the l10n_es value', () => {
    expect(posOrderInvoiceType({ ...base, moveType: 'out_receipt', currentType: 'F2' })).toBe('F2');
    expect(posOrderInvoiceType({ ...base, moveType: 'entry', currentType: null })).toBeNull();
  });
});

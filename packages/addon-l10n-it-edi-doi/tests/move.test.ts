import { describe, expect, test } from 'bun:test';
import {
  declarationFiscalPosition,
  moveDirectionSign,
  moveDoiAmount,
  moveDoiDate,
  moveDoiUse,
  movePostErrors,
  selectDeclaration,
} from '@odoo/addon-l10n-it-edi-doi';

// account_move.py (l10n_it_edi_doi) and account_move.py (account) references.

describe('move Declaration of Intent values', () => {
  test('the date falls back to today', () => {
    // l10n_it_edi_doi/account_move.py:42-45.
    expect(moveDoiDate('2019-01-01', '2020-02-02')).toBe('2019-01-01');
    expect(moveDoiDate(null, '2020-02-02')).toBe('2020-02-02');
  });

  test('use is the selected declaration or an Italian sale document', () => {
    // l10n_it_edi_doi/account_move.py:47-54, sale types from account_move.py:7397-7398.
    expect(moveDoiUse(5, 'FR', 'in_invoice')).toBe(true);
    expect(moveDoiUse(null, 'IT', 'out_invoice')).toBe(true);
    expect(moveDoiUse(null, 'IT', 'out_refund')).toBe(true);
    expect(moveDoiUse(null, 'IT', 'in_invoice')).toBe(false);
    expect(moveDoiUse(null, 'FR', 'out_invoice')).toBe(false);
  });

  test('direction sign follows account_move.py:1196-1201', () => {
    expect(moveDirectionSign('out_invoice')).toBe(-1);
    expect(moveDirectionSign('in_refund')).toBe(-1);
    expect(moveDirectionSign('out_refund')).toBe(1);
    expect(moveDirectionSign('in_invoice')).toBe(1);
    expect(moveDirectionSign('in_receipt')).toBe(1);
    expect(moveDirectionSign('entry')).toBe(1);
  });
});

describe('declaration selection', () => {
  // l10n_it_edi_doi/account_move.py:56-74 (identical to sale_order.py:53-71).
  const base = {
    use: true,
    state: 'draft',
    currentId: null,
    currentValidityWarnings: [],
    fetchedId: 7,
  };

  test('cleared when not in use', () => {
    expect(selectDeclaration({ ...base, use: false, currentId: 5 })).toBeNull();
  });

  test('cleared when set on a non-draft document', () => {
    expect(selectDeclaration({ ...base, state: 'posted' })).toBeNull();
    expect(selectDeclaration({ ...base, state: 'posted', currentId: 5 })).toBe(5);
  });

  test('a manually set declaration is kept while valid', () => {
    expect(selectDeclaration({ ...base, currentId: 5 })).toBe(5);
    expect(selectDeclaration({ ...base, currentId: 5, currentValidityWarnings: ['warning'] })).toBe(
      7,
    );
  });

  test('otherwise the fetched declaration is used', () => {
    expect(selectDeclaration(base)).toBe(7);
    expect(selectDeclaration({ ...base, fetchedId: null })).toBeNull();
  });
});

describe('move Declaration of Intent amount', () => {
  // l10n_it_edi_doi/account_move.py:76-96.
  const lines = [
    { taxIds: [3], priceSubtotal: 1000 },
    { taxIds: [1, 3], priceSubtotal: 500 },
    { taxIds: [1], priceSubtotal: 2000 },
  ];

  test('zero without tax or declaration', () => {
    expect(moveDoiAmount(lines, null, true, -1)).toBe(0);
    expect(moveDoiAmount(lines, 3, false, -1)).toBe(0);
  });

  test('signed subtotal of the lines carrying the tax', () => {
    expect(moveDoiAmount(lines, 3, true, -1)).toBe(1500);
    expect(moveDoiAmount(lines, 3, true, 1)).toBe(-1500);
    expect(moveDoiAmount([], 3, true, -1)).toBe(0);
  });
});

describe('declaration fiscal position', () => {
  // l10n_it_edi_doi/account_move.py:145-151.
  test('the declaration fiscal position wins when both are set', () => {
    expect(declarationFiscalPosition(7, 9, 5)).toBe(9);
    expect(declarationFiscalPosition(7, null, 5)).toBe(7);
    expect(declarationFiscalPosition(7, 9, null)).toBe(7);
    expect(declarationFiscalPosition(null, 9, 5)).toBe(9);
  });
});

describe('move post checks', () => {
  // l10n_it_edi_doi/account_move.py:175-200.
  const tax = { id: 3, name: '0% E' };

  test('blocking warnings are collected for a selected declaration', () => {
    expect(
      movePostErrors({
        declarationSelected: true,
        blockingValidityWarnings: ['first', 'second'],
        declarationTax: tax,
        lines: [{ taxIds: [3] }],
      }),
    ).toEqual(['first', 'second']);
  });

  test('warnings are ignored without a declaration', () => {
    expect(
      movePostErrors({
        declarationSelected: false,
        blockingValidityWarnings: ['first'],
        declarationTax: null,
        lines: [],
      }),
    ).toEqual([]);
  });

  test('the declaration tax requires a declaration', () => {
    expect(
      movePostErrors({
        declarationSelected: false,
        blockingValidityWarnings: [],
        declarationTax: tax,
        lines: [{ taxIds: [1] }, { taxIds: [1, 3] }],
      }),
    ).toEqual(['Given the tax 0% E is applied, there should be a Declaration of Intent selected.']);
  });

  test('no error when the tax is not on any line', () => {
    expect(
      movePostErrors({
        declarationSelected: false,
        blockingValidityWarnings: [],
        declarationTax: tax,
        lines: [{ taxIds: [1] }],
      }),
    ).toEqual([]);
  });
});

import { describe, expect, test } from 'bun:test';

import { isPosEntryTransactionMove } from '@odoo/addon-l10n-fr-pdp-pos';

// Source: odoo-old/addons/l10n_fr_pdp_pos/models/res_company.py (Odoo 20 @
// 67611077d3ee), the POS entry SELECT added to _l10n_fr_pdp_get_f10_moves_query.

describe('_l10n_fr_pdp_get_f10_moves_query POS entry branch (res_company.py:12-27)', () => {
  test('a posted POS sale entry is part of Flow 10', () => {
    expect(
      isPosEntryTransactionMove({
        moveType: 'entry',
        posSessionSalesId: 12,
        state: 'posted',
      }),
    ).toBe(true);
  });

  test('a posted POS refund entry is part of Flow 10', () => {
    expect(
      isPosEntryTransactionMove({
        moveType: 'entry',
        posSessionRefundsId: 13,
        state: 'posted',
      }),
    ).toBe(true);
  });

  test('a reversed POS entry is not', () => {
    expect(
      isPosEntryTransactionMove({
        moveType: 'entry',
        posSessionSalesId: 12,
        reversedPosOrderId: 4,
        state: 'posted',
      }),
    ).toBe(false);
  });

  test('a non-posted entry is not', () => {
    expect(
      isPosEntryTransactionMove({
        moveType: 'entry',
        posSessionSalesId: 12,
        state: 'draft',
      }),
    ).toBe(false);
  });

  test('an entry without a POS session link is not', () => {
    expect(isPosEntryTransactionMove({ moveType: 'entry', state: 'posted' })).toBe(false);
    expect(
      isPosEntryTransactionMove({
        moveType: 'entry',
        posSessionSalesId: null,
        posSessionRefundsId: null,
        state: 'posted',
      }),
    ).toBe(false);
  });

  test('the POS invoice itself is not an entry transaction', () => {
    // The closing entry is the entry move; the session's sale_move_ids are
    // out_invoice moves handled by reportsPosIsTransactionEntry.
    expect(
      isPosEntryTransactionMove({
        moveType: 'out_invoice',
        posSessionSalesId: 12,
        state: 'posted',
      }),
    ).toBe(false);
  });
});

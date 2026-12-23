import { describe, expect, test } from 'bun:test';

import {
  isSaleForPos,
  reportsPosIsTransactionEntry,
  suppressesMatchedTransactions,
} from '@odoo/addon-l10n-fr-pdp-pos';

// Source: odoo-old/addons/l10n_fr_pdp_pos/models/account_move.py (Odoo 20 @
// 67611077d3ee) and tests/test_pos_flow_lifecycle.py.

describe('_l10n_fr_pdp_reports_pos_is_transaction_entry (account_move.py:7-8)', () => {
  test('a customer invoice from a POS session is a transaction entry', () => {
    // test_pos_closing_entry_is_reportable_b2c_transaction: the closed
    // session's sale_move_ids are out_invoice moves with pos_session_ids.
    expect(
      reportsPosIsTransactionEntry({
        moveType: 'out_invoice',
        posSessionIds: [7],
      }),
    ).toBe(true);
  });

  test('the reversal of a POS order is not', () => {
    expect(
      reportsPosIsTransactionEntry({
        moveType: 'out_invoice',
        posSessionIds: [7],
        reversedPosOrderId: 3,
      }),
    ).toBe(false);
  });

  test('another move type is not', () => {
    expect(reportsPosIsTransactionEntry({ moveType: 'out_refund', posSessionIds: [7] })).toBe(
      false,
    );
    expect(reportsPosIsTransactionEntry({ moveType: 'entry', posSessionIds: [7] })).toBe(false);
    expect(reportsPosIsTransactionEntry({ moveType: 'in_invoice', posSessionIds: [7] })).toBe(
      false,
    );
  });

  test('a move without a POS session is not', () => {
    // test_regular_misc_entry_is_not_reported_as_pos_sale: a posted misc
    // entry has no pos_session_ids.
    expect(reportsPosIsTransactionEntry({ moveType: 'out_invoice', posSessionIds: [] })).toBe(
      false,
    );
    expect(reportsPosIsTransactionEntry({ moveType: 'out_invoice', posSessionIds: null })).toBe(
      false,
    );
    expect(reportsPosIsTransactionEntry({ moveType: 'out_invoice' })).toBe(false);
  });
});

describe('_l10n_fr_pdp_is_sale (account_move.py:10-11)', () => {
  const posEntry = { moveType: 'out_invoice', posSessionIds: [7] };
  const notPosEntry = { moveType: 'entry' };

  test('the parent answer is never narrowed', () => {
    expect(isSaleForPos(true, notPosEntry)).toBe(true);
    expect(isSaleForPos(true, posEntry)).toBe(true);
  });

  test('a POS transaction entry is a sale even when the parent says no', () => {
    expect(isSaleForPos(false, posEntry)).toBe(true);
    expect(isSaleForPos(false, notPosEntry)).toBe(false);
  });
});

describe('_l10n_fr_pdp_get_matched_transactions (account_move.py:13-16)', () => {
  test('a POS transaction entry suppresses the parent matching', () => {
    expect(
      suppressesMatchedTransactions({
        moveType: 'out_invoice',
        posSessionIds: [7],
      }),
    ).toBe(true);
  });

  test('any other move delegates to the parent matching', () => {
    expect(suppressesMatchedTransactions({ moveType: 'entry' })).toBe(false);
    expect(
      suppressesMatchedTransactions({
        moveType: 'out_invoice',
        posSessionIds: [7],
        reversedPosOrderId: 3,
      }),
    ).toBe(false);
  });
});

import { describe, expect, test } from 'bun:test';

import { isOwnCheckOriginPayment, splitMoveCleanupAction } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_latam_check/models/account_move.py:8-12 and
// models/account_payment.py:173-180.

describe('move-side check decisions', () => {
  test('only own-check origin payments trigger the split-move cleanup', () => {
    expect(isOwnCheckOriginPayment('own_checks')).toBe(true);
    expect(isOwnCheckOriginPayment('new_third_party_checks')).toBe(false);
    expect(isOwnCheckOriginPayment(null)).toBe(false);
  });

  test('a check on the payment move is only unlinked, others are drafted and deleted', () => {
    expect(splitMoveCleanupAction(1n, 1n)).toBe('clearOutstandingLine');
    expect(splitMoveCleanupAction(1n, 2n)).toBe('draftAndUnlinkMove');
    // Odoo calls button_draft/unlink on an empty recordset harmlessly.
    expect(splitMoveCleanupAction(1n, null)).toBe('draftAndUnlinkMove');
    expect(splitMoveCleanupAction(null, null)).toBe('clearOutstandingLine');
  });
});

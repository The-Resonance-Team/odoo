import { describe, expect, test } from 'bun:test';

import { blockedLaterOperations, laterOperationError } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_latam_check/models/account_payment.py:143-161.
// Odoo tests: tests/test_third_party_checks.py
// (test_undo_operation_in_the_middle_of_the_check_history,
// test_undo_a_whole_chain_of_operations_at_once, test_undo_a_suffix_of_a_longer_chain).

const check = {
  displayName: 'CHK1',
  operations: [
    { id: 1n, displayName: 'reception' },
    { id: 2n, displayName: 'transfer out' },
    { id: 3n, displayName: 'transfer in' },
  ],
};

describe('_check_no_later_operation', () => {
  test('undoing a middle operation is blocked by the later one', () => {
    expect(
      blockedLaterOperations({ payments: [{ id: 2n, state: 'paid' }], checks: [check] }),
    ).toEqual([{ checkDisplayName: 'CHK1', operationDisplayName: 'transfer in' }]);
  });

  test('undoing the last operation is allowed', () => {
    expect(
      blockedLaterOperations({ payments: [{ id: 3n, state: 'paid' }], checks: [check] }),
    ).toEqual([]);
  });

  test('undoing a suffix of the chain is allowed', () => {
    expect(
      blockedLaterOperations({
        payments: [
          { id: 2n, state: 'paid' },
          { id: 3n, state: 'paid' },
        ],
        checks: [check],
      }),
    ).toEqual([]);
  });

  test('undoing the whole chain at once is allowed', () => {
    expect(
      blockedLaterOperations({
        payments: [
          { id: 1n, state: 'paid' },
          { id: 2n, state: 'paid' },
          { id: 3n, state: 'paid' },
        ],
        checks: [check],
      }),
    ).toEqual([]);
  });

  test('undoing the first operation alone is blocked', () => {
    expect(
      blockedLaterOperations({ payments: [{ id: 1n, state: 'paid' }], checks: [check] }),
    ).toEqual([{ checkDisplayName: 'CHK1', operationDisplayName: 'transfer in' }]);
  });

  test('draft and canceled payments are not part of the chain', () => {
    expect(
      blockedLaterOperations({ payments: [{ id: 2n, state: 'draft' }], checks: [check] }),
    ).toEqual([]);
    expect(
      blockedLaterOperations({ payments: [{ id: 2n, state: 'canceled' }], checks: [check] }),
    ).toEqual([]);
  });

  test('the only operation of a check can always be undone', () => {
    const sole = {
      displayName: 'CHK2',
      operations: [{ id: 9n, displayName: 'reception' }],
    };
    expect(
      blockedLaterOperations({ payments: [{ id: 9n, state: 'paid' }], checks: [sole] }),
    ).toEqual([]);
  });

  test('the error lists every blocked check', () => {
    const error = laterOperationError({
      payments: [
        { id: 2n, state: 'paid' },
        { id: 8n, state: 'paid' },
      ],
      checks: [
        check,
        {
          displayName: 'CHK2',
          operations: [
            { id: 8n, displayName: 'reception' },
            { id: 9n, displayName: 'delivery' },
          ],
        },
      ],
    });
    expect(error).toBe(
      "You can't cancel or re-open a payment if its checks have been moved by a later operation. " +
        'Please undo that operation first.\nChecks:\n* CHK1 (transfer in)\n* CHK2 (delivery)',
    );
    expect(
      laterOperationError({ payments: [{ id: 3n, state: 'paid' }], checks: [check] }),
    ).toBeNull();
  });
});

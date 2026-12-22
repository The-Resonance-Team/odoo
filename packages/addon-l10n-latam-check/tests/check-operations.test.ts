import { describe, expect, test } from 'bun:test';

import {
  checkOperationsAction,
  computeCompanyId,
  computeCurrentJournalId,
  computeOnHand,
  getCheckOperations,
  getLastOperation,
  type CheckOperation,
} from '../index';

// Odoo 20 source: odoo-old/addons/l10n_latam_check/models/l10n_latam_check.py:88-114,
// :185-208, :214-231. The Odoo tests behind these values are in
// tests/test_third_party_checks.py (current journal, last operation, on hand).

function operation(overrides: Partial<CheckOperation> & { id: bigint }): CheckOperation {
  return {
    originId: overrides.id,
    paymentType: 'inbound',
    state: 'paid',
    date: '2023-11-06',
    journalId: 1n,
    companyId: 1n,
    moveCreateDate: '2023-11-06 08:00:00',
    writeDate: '2023-11-06 08:00:00',
    displayName: `payment ${overrides.id}`,
    ...overrides,
  };
}

describe('_get_operations ordering and filter', () => {
  test('draft and canceled payments are not operations', () => {
    const operations = [
      operation({ id: 1n, state: 'draft' }),
      operation({ id: 2n, state: 'canceled' }),
      operation({ id: 3n, state: 'paid' }),
      operation({ id: 4n, state: 'in_payment' }),
    ];
    expect(getCheckOperations(operations).map((item) => item.id)).toEqual([3n, 4n]);
  });

  test('sorts by date, then move create date, then origin id', () => {
    const operations = [
      operation({ id: 4n, date: '2023-11-07', moveCreateDate: '2023-11-07 08:00:00' }),
      operation({ id: 3n, date: '2023-11-06', moveCreateDate: '2023-11-06 09:00:00' }),
      operation({ id: 2n, date: '2023-11-06', moveCreateDate: '2023-11-06 08:00:00' }),
      operation({
        id: 1n,
        date: '2023-11-06',
        moveCreateDate: '2023-11-06 08:00:00',
        originId: 0n,
      }),
    ];
    expect(getCheckOperations(operations).map((item) => item.id)).toEqual([1n, 2n, 3n, 4n]);
  });

  test('falls back on the write date when there is no move', () => {
    const operations = [
      operation({ id: 1n, moveCreateDate: null, writeDate: '2023-11-06 10:00:00' }),
      operation({ id: 2n, moveCreateDate: null, writeDate: '2023-11-06 08:00:00' }),
    ];
    expect(getCheckOperations(operations).map((item) => item.id)).toEqual([2n, 1n]);
  });

  test('the last operation is the most recent confirmed one', () => {
    const operations = [
      operation({ id: 1n, date: '2023-11-06' }),
      operation({ id: 2n, date: '2023-11-07' }),
      operation({ id: 3n, date: '2023-11-08', state: 'draft' }),
    ];
    expect(getLastOperation(operations)?.id).toBe(2n);
    expect(getLastOperation([])).toBeNull();
  });
});

describe('_compute_current_journal', () => {
  test('the last inbound operation puts the check in its journal', () => {
    expect(
      computeCurrentJournalId([
        operation({ id: 1n, paymentType: 'outbound', journalId: 1n }),
        operation({ id: 2n, paymentType: 'inbound', journalId: 7n, date: '2023-11-07' }),
      ]),
    ).toBe(7n);
  });

  test('a last outbound operation leaves no current journal', () => {
    expect(
      computeCurrentJournalId([
        operation({ id: 1n, paymentType: 'inbound', journalId: 7n }),
        operation({ id: 2n, paymentType: 'outbound', journalId: 7n, date: '2023-11-07' }),
      ]),
    ).toBeNull();
  });

  test('no operation means no journal', () => {
    expect(computeCurrentJournalId([])).toBeNull();
  });
});

describe('_compute_on_hand', () => {
  test('a cash journal is on hand, a bank journal was deposited', () => {
    expect(computeOnHand('cash')).toBe(true);
    expect(computeOnHand('bank')).toBe(false);
    expect(computeOnHand(null)).toBe(false);
  });
});

describe('_compute_company_id', () => {
  test('the last operation company wins over the payment company', () => {
    expect(
      computeCompanyId(
        [
          operation({ id: 1n, companyId: 3n }),
          operation({ id: 2n, companyId: 2n, date: '2023-11-07' }),
        ],
        1n,
      ),
    ).toBe(2n);
  });

  test('without an operation the payment company is used', () => {
    expect(computeCompanyId([], 1n)).toBe(1n);
  });
});

describe('button_open_check_operations', () => {
  test('builds the window action on the confirmed operations', () => {
    expect(
      checkOperationsAction({
        operations: [
          { id: 1n, state: 'paid' },
          { id: 2n, state: 'draft' },
          { id: 3n, state: 'in_payment' },
        ],
        listViewId: 12n,
      }),
    ).toEqual({
      name: 'Check Operations',
      type: 'ir.actions.act_window',
      resModel: 'account.payment',
      views: [
        [12n, 'list'],
        [null, 'form'],
      ],
      context: { create: false },
      domain: [['id', 'in', [1n, 3n]]],
    });
  });
});

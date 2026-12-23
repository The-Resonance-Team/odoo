import { describe, expect, test } from 'bun:test';

import {
  computeExpenseCounts,
  computeIsLinkedToExpenseWithAttachment,
  expenseOrderQueryDomain,
  getExpenseAttachmentsNotLinkedYet,
  planCopyReinvoicedExpenseReceipts,
  searchDisplayNameDomain,
} from '@odoo/addon-sale-expense';

// Odoo 20 source: odoo-old/addons/sale_expense/models/sale_order.py (pinned
// 67611077d3ee): _compute_is_linked_to_expense_with_attachment :20-24,
// _get_expense_attachments_not_linked_yet :26-43, _search_display_name :45-59,
// _compute_expense_count :61-69, action_copy_reinvoiced_expense_receipts
// :71-79. Odoo cases: addons/sale_expense/tests/test_sale_expense.py:14-89
// (expense count), :134-230 (attachment selection).

describe('getExpenseAttachmentsNotLinkedYet (_get_expense_attachments_not_linked_yet, :26-43)', () => {
  test('an already linked checksum is filtered out, per order', () => {
    const orders = [
      {
        id: 1n,
        expenseAttachments: [
          { id: 11n, name: 'a.txt', checksum: 'aa' },
          { id: 12n, name: 'b.txt', checksum: 'bb' },
        ],
      },
      { id: 2n, expenseAttachments: [{ id: 21n, name: 'c.txt', checksum: 'cc' }] },
    ];
    const existing = new Map<bigint, readonly (string | null)[]>([[1n, ['aa']]]);
    expect([...getExpenseAttachmentsNotLinkedYet(orders, existing)]).toEqual([
      [1n, [[12n, 'b.txt']]],
      [2n, [[21n, 'c.txt']]],
    ]);
  });

  test('an order without existing attachments keeps all of them', () => {
    const orders = [{ id: 1n, expenseAttachments: [{ id: 11n, name: null, checksum: null }] }];
    expect([...getExpenseAttachmentsNotLinkedYet(orders, new Map())]).toEqual([
      [1n, [[11n, null]]],
    ]);
  });
});

describe('computeIsLinkedToExpenseWithAttachment (_compute_is_linked_to_expense_with_attachment, :20-24)', () => {
  test('a non-empty attachment list is true, an empty or missing one false', () => {
    const map = new Map<bigint, readonly (readonly [bigint, string | null])[]>([
      [1n, [[11n, 'a']]],
    ]);
    expect([...computeIsLinkedToExpenseWithAttachment([1n, 2n], map)]).toEqual([
      [1n, true],
      [2n, false],
    ]);
  });

  test('an empty list is false even though a JS array is truthy', () => {
    const map = new Map<bigint, readonly (readonly [bigint, string | null])[]>([[1n, []]]);
    expect(computeIsLinkedToExpenseWithAttachment([1n], map).get(1n)).toBe(false);
  });
});

describe('_search_display_name (:45-59)', () => {
  const baseDomain = [['name', 'ilike', 'SO']] as const;

  test('the searched domain adds confirmed orders and allowed companies', () => {
    expect(expenseOrderQueryDomain(baseDomain, [2n, 3n])).toEqual([
      ['name', 'ilike', 'SO'],
      ['state', '=', 'sale'],
      ['company_id', 'in', [2n, 3n]],
    ]);
  });

  test('without the all-order context the base domain is kept', () => {
    expect(
      searchDisplayNameDomain({
        allOrderContext: false,
        isSaleSalesman: true,
        isSalesmanAllLeads: false,
        operator: 'ilike',
        value: 'SO',
        baseDomain,
        matchingOrderIds: [1n],
      }),
    ).toEqual(baseDomain);
  });

  test('an all-leads user keeps the base domain', () => {
    expect(
      searchDisplayNameDomain({
        allOrderContext: true,
        isSaleSalesman: true,
        isSalesmanAllLeads: true,
        operator: 'ilike',
        value: 'SO',
        baseDomain,
        matchingOrderIds: [1n],
      }),
    ).toEqual(baseDomain);
  });

  test('a sale salesman sees every matching order by id', () => {
    expect(
      searchDisplayNameDomain({
        allOrderContext: true,
        isSaleSalesman: true,
        isSalesmanAllLeads: false,
        operator: 'ilike',
        value: 'SO',
        baseDomain,
        matchingOrderIds: [4n, 5n],
      }),
    ).toEqual([['id', 'in', [4n, 5n]]]);
  });

  test('negative operators are not supported', () => {
    expect(
      searchDisplayNameDomain({
        allOrderContext: true,
        isSaleSalesman: true,
        isSalesmanAllLeads: false,
        operator: 'not ilike',
        value: 'SO',
        baseDomain,
        matchingOrderIds: [4n],
      }),
    ).toBeNull();
  });
});

describe('computeExpenseCounts (_compute_expense_count, :61-69)', () => {
  // test_sale_expense.py:14-89: the count follows the linked expenses.
  test('counts per order, zero without expenses', () => {
    expect([...computeExpenseCounts([1n, 2n], [{ saleOrderId: 1n, count: 2 }])]).toEqual([
      [1n, 2],
      [2n, 0],
    ]);
  });
});

describe('planCopyReinvoicedExpenseReceipts (action_copy_reinvoiced_expense_receipts, :71-79)', () => {
  // test_sale_expense.py:134-230: the button opens the selection wizard.
  test('with expense attachments the selection wizard opens', () => {
    expect(
      planCopyReinvoicedExpenseReceipts({ saleOrderId: 5n, expenseAttachmentIds: [11n, 12n] }),
    ).toEqual({ action: 'open-wizard', wizardValues: { saleOrderId: 5n } });
  });

  test('without any attachment Odoo raises', () => {
    expect(
      planCopyReinvoicedExpenseReceipts({ saleOrderId: 5n, expenseAttachmentIds: [] }),
    ).toEqual({ action: 'error', error: 'no-attachment' });
  });
});

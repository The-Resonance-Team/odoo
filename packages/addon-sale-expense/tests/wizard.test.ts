import { describe, expect, test } from 'bun:test';

import {
  computeSelectedAttachments,
  getSelectedAttachmentIds,
  planImportAttachments,
} from '@odoo/addon-sale-expense';

// Odoo 20 source: odoo-old/addons/sale_expense/wizard/expense_attachment_selection_wizard.py
// (pinned 67611077d3ee): _compute_selected_attachments :16-24,
// action_import_attachments :26-49. Odoo case:
// addons/sale_expense/tests/test_sale_expense.py:134-230.

const attachmentsByOrder = new Map<bigint, readonly (readonly [bigint, string | null])[]>([
  [
    5n,
    [
      [11n, 'receipt_1.txt'],
      [12n, 'receipt_2.txt'],
    ],
  ],
]);

describe('computeSelectedAttachments (_compute_selected_attachments, :16-24)', () => {
  test('the not yet linked attachments are all selected', () => {
    expect(computeSelectedAttachments(attachmentsByOrder, 5n)).toEqual([
      { id: 11n, name: 'receipt_1.txt', selected: true },
      { id: 12n, name: 'receipt_2.txt', selected: true },
    ]);
  });

  test('an order without attachments or no order selects nothing', () => {
    expect(computeSelectedAttachments(attachmentsByOrder, 6n)).toEqual([]);
    expect(computeSelectedAttachments(attachmentsByOrder, null)).toEqual([]);
  });
});

describe('getSelectedAttachmentIds', () => {
  test('only the checked rows', () => {
    expect(
      getSelectedAttachmentIds([
        { id: 11n, name: 'a', selected: true },
        { id: 12n, name: 'b', selected: false },
      ]),
    ).toEqual([11n]);
  });
});

describe('planImportAttachments (action_import_attachments, :26-49)', () => {
  const selectedAttachments = [
    { id: 11n, name: 'a', selected: true },
    { id: 12n, name: 'b', selected: false },
  ];

  test('only selected attachments linked to expenses are copied', () => {
    expect(
      planImportAttachments({
        selectedAttachments,
        expenseAttachmentIds: [12n, 11n],
        saleOrderModel: 'sale.order',
        saleOrderId: 5n,
      }),
    ).toEqual({
      action: 'import',
      // The expense attachment order is preserved, not the selection order.
      attachmentIds: [11n],
      copyValues: { res_model: 'sale.order', res_id: 5n },
    });
  });

  test('a selected attachment of another order is ignored', () => {
    expect(
      planImportAttachments({
        selectedAttachments: [{ id: 99n, name: 'other', selected: true }],
        expenseAttachmentIds: [11n],
        saleOrderModel: 'sale.order',
        saleOrderId: 5n,
      }),
    ).toEqual({ action: 'error', error: 'no-attachment' });
  });

  test('selecting nothing raises', () => {
    expect(
      planImportAttachments({
        selectedAttachments: [{ id: 11n, name: 'a', selected: false }],
        expenseAttachmentIds: [11n],
        saleOrderModel: 'sale.order',
        saleOrderId: 5n,
      }),
    ).toEqual({ action: 'error', error: 'no-attachment' });
  });
});

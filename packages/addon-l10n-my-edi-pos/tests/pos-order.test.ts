import { describe, expect, test } from 'bun:test';

import {
  MYINVOIS_STATE_SELECTION,
  POS_CONSOLIDATED_INVOICE_RELATION,
  activeConsolidatedInvoice,
  computePosEdiState,
  isSubmittedState,
  linkedOrderCount,
  posOrderDateRange,
} from '@odoo/addon-l10n-my-edi-pos';

describe('field mapping (pos_order.py:15-39)', () => {
  test('the MyInvois state selection is the Odoo one', () => {
    expect(MYINVOIS_STATE_SELECTION).toEqual([
      ['in_progress', 'Validation In Progress'],
      ['valid', 'Valid'],
      ['rejected', 'Rejected'],
      ['invalid', 'Invalid'],
      ['cancelled', 'Cancelled'],
    ]);
  });

  test('the consolidated invoice relation maps both columns', () => {
    expect(POS_CONSOLIDATED_INVOICE_RELATION.relation).toBe('myinvois_document_pos_order_rel');
    expect(POS_CONSOLIDATED_INVOICE_RELATION.orderColumn).toBe('order_id');
    expect(POS_CONSOLIDATED_INVOICE_RELATION.documentColumn).toBe('document_id');
  });
});

describe('computePosEdiState (pos_order.py:41-48)', () => {
  test('the active consolidated invoice state wins', () => {
    expect(
      computePosEdiState({
        activeConsolidatedInvoice: { myinvoisState: 'valid' },
        accountMoveState: 'rejected',
      }),
    ).toBe('valid');
  });

  test('an active invoice without state does not fall back to the move', () => {
    expect(
      computePosEdiState({
        activeConsolidatedInvoice: { myinvoisState: null },
        accountMoveState: 'valid',
      }),
    ).toBeNull();
  });

  test('without a consolidated invoice the move state is used', () => {
    expect(
      computePosEdiState({ activeConsolidatedInvoice: null, accountMoveState: 'rejected' }),
    ).toBe('rejected');
    expect(computePosEdiState({ activeConsolidatedInvoice: null })).toBeNull();
  });
});

describe('activeConsolidatedInvoice (pos_order.py:139-141)', () => {
  const docA = { id: 1, myinvoisState: 'valid' as const };
  const docB = { id: 2, myinvoisState: 'rejected' as const };
  const docC = { id: 3, myinvoisState: 'in_progress' as const };

  test('the union keeps the first occurrence across orders', () => {
    expect(activeConsolidatedInvoice([[docA, docB], [docB], []])).toEqual([docA, docB]);
  });

  test('in-progress documents are only included on demand', () => {
    expect(activeConsolidatedInvoice([[docC]], false)).toEqual([]);
    expect(activeConsolidatedInvoice([[docC]], true)).toEqual([docC]);
  });

  test('invalid and cancelled documents are never active', () => {
    expect(
      activeConsolidatedInvoice(
        [
          [
            { id: 4, myinvoisState: 'invalid' },
            { id: 5, myinvoisState: 'cancelled' },
          ],
        ],
        true,
      ),
    ).toEqual([]);
  });
});

describe('isSubmittedState (pos_order.py:76-78, 106-107)', () => {
  test('in-progress, valid and rejected are submitted', () => {
    expect(isSubmittedState('in_progress')).toBe(true);
    expect(isSubmittedState('valid')).toBe(true);
    expect(isSubmittedState('rejected')).toBe(true);
  });

  test('invalid, cancelled and empty are not', () => {
    expect(isSubmittedState('invalid')).toBe(false);
    expect(isSubmittedState('cancelled')).toBe(false);
    expect(isSubmittedState(null)).toBe(false);
    expect(isSubmittedState(undefined)).toBe(false);
  });
});

describe('linkedOrderCount and posOrderDateRange (myinvois_document_pos.py:57-69)', () => {
  test('the count is the number of linked orders', () => {
    expect(linkedOrderCount([1, 2, 3])).toBe(3);
    expect(linkedOrderCount([])).toBe(0);
  });

  test('the range reads oldest to latest from the reverse chronological recordset', () => {
    const range = posOrderDateRange([
      new Date('2025-01-05T10:00:00Z'),
      new Date('2025-01-03T10:00:00Z'),
      new Date('2025-01-01T10:00:00Z'),
    ]);
    expect(range).toBe('2025-01-01 to 2025-01-05');
  });

  test('a single order repeats its date', () => {
    expect(posOrderDateRange([new Date('2025-01-01T23:30:00Z')])).toBe('2025-01-01 to 2025-01-01');
  });

  test('no order keeps the empty Char', () => {
    expect(posOrderDateRange([])).toBeNull();
  });
});

import { describe, expect, test } from 'bun:test';

import {
  compareDocuments,
  draftableError,
  enableSendInvoicesOverride,
  pendingDocumentValues,
  showResetToDraftOverride,
  type DocumentSnapshot,
} from '@odoo/addon-l10n-gr-edi-e-invoo';

function document(
  overrides: Partial<DocumentSnapshot> & Pick<DocumentSnapshot, 'id'>,
): DocumentSnapshot {
  return { datetime: '2024-01-01 12:00:00', state: 'invoice_sent', ...overrides };
}

describe('compareDocuments', () => {
  test('datetime descending, then id descending', () => {
    const older = document({ id: 1, datetime: '2024-01-01 12:00:00' });
    const newer = document({ id: 2, datetime: '2024-01-01 13:00:00' });
    const newerSameTime = document({ id: 3, datetime: '2024-01-01 13:00:00' });
    expect([older, newer].sort(compareDocuments)).toEqual([newer, older]);
    expect([newer, newerSameTime].sort(compareDocuments)).toEqual([newerSameTime, newer]);
  });
});

describe('pendingDocumentValues', () => {
  test('writes the first submitted document when it is pending', () => {
    const documents = [
      document({ id: 1, datetime: '2024-01-01 12:00:00', state: 'invoice_sent' }),
      document({
        id: 2,
        datetime: '2024-01-01 13:00:00',
        state: 'invoice_pending',
        mydataMark: 'MARK',
        mydataClsMark: 'CLS',
        attachmentId: 9,
      }),
    ];
    expect(pendingDocumentValues(documents)).toEqual({
      state: 'invoice_pending',
      mydata_mark: 'MARK',
      mydata_cls_mark: 'CLS',
      attachment_id: 9,
    });
  });

  test('same timestamp: the highest id wins', () => {
    const documents = [
      document({ id: 1, state: 'invoice_sent' }),
      document({ id: 2, state: 'invoice_pending' }),
    ];
    expect(pendingDocumentValues(documents)?.state).toBe('invoice_pending');
  });

  test('does not override a newer sent document', () => {
    const documents = [
      document({ id: 1, datetime: '2024-01-01 12:00:00', state: 'invoice_pending' }),
      document({ id: 2, datetime: '2024-01-01 13:00:00', state: 'invoice_sent' }),
    ];
    expect(pendingDocumentValues(documents)).toBeNull();
  });

  test('ignores error documents and empty sets', () => {
    expect(pendingDocumentValues([document({ id: 1, state: 'invoice_error' })])).toBeNull();
    expect(pendingDocumentValues([])).toBeNull();
  });
});

describe('showResetToDraftOverride', () => {
  test('pending moves cannot be reset', () => {
    expect(showResetToDraftOverride('invoice_pending')).toBe(false);
    expect(showResetToDraftOverride('invoice_sent')).toBeNull();
    expect(showResetToDraftOverride(false)).toBeNull();
  });
});

describe('draftableError', () => {
  test('pending and sent invoices are refused', () => {
    expect(draftableError('invoice_pending')).toBe('You cannot reset this invoice to draft.');
    expect(draftableError('invoice_sent')).toBe('You cannot reset this invoice to draft.');
    expect(draftableError('bill_sent')).toBeNull();
    expect(draftableError(false)).toBeNull();
  });
});

describe('enableSendInvoicesOverride', () => {
  test('only pending moves are overridden', () => {
    expect(
      enableSendInvoicesOverride({ state: 'invoice_pending', eligible: true, isSale: true }),
    ).toBe(true);
    expect(
      enableSendInvoicesOverride({ state: 'invoice_pending', eligible: false, isSale: true }),
    ).toBe(false);
    expect(
      enableSendInvoicesOverride({ state: 'invoice_pending', eligible: true, isSale: false }),
    ).toBe(false);
    expect(
      enableSendInvoicesOverride({ state: 'invoice_sent', eligible: true, isSale: true }),
    ).toBeNull();
  });
});

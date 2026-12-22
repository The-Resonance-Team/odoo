import { describe, expect, test } from 'bun:test';

import {
  allowsResetToDraft,
  documentState,
  filterWaiting,
  isWaiting,
  lastDocument,
  moveWarning,
  rejectedCountsByJournal,
} from '../index';
import type { VerifactuDocumentLike } from '../index';

// Documents arrive in Odoo's _order (create_date DESC, id DESC): most recent first.
const doc = (overrides: Partial<VerifactuDocumentLike> = {}): VerifactuDocumentLike => ({
  documentType: 'submission',
  state: null,
  hasJsonAttachment: true,
  ...overrides,
});

describe('waiting documents (verifactu_document.py:301-302)', () => {
  test('a document waits only without a state and with a JSON', () => {
    expect(isWaiting(doc())).toBe(true);
    expect(isWaiting(doc({ state: 'accepted' }))).toBe(false);
    expect(isWaiting(doc({ hasJsonAttachment: false }))).toBe(false);
    expect(filterWaiting([doc(), doc({ state: 'rejected' })])).toHaveLength(1);
  });
});

describe('lastDocument (verifactu_document.py:304-305)', () => {
  test('the most recent document of the type with a JSON', () => {
    const recent = doc({ state: 'accepted' });
    const older = doc({ state: 'rejected' });
    expect(lastDocument([recent, older], 'submission')).toBe(recent);
    expect(lastDocument([doc({ hasJsonAttachment: false }), older], 'submission')).toBe(older);
    expect(lastDocument([recent], 'cancellation')).toBeNull();
  });
});

describe('documentState (verifactu_document.py:307-321)', () => {
  test('no document gives no state', () => {
    expect(documentState([])).toBeNull();
    expect(documentState([doc()])).toBeNull();
  });

  test('the most recent registered document wins', () => {
    expect(documentState([doc({ state: 'accepted' }), doc({ state: 'rejected' })])).toBe(
      'accepted',
    );
    expect(documentState([doc({ state: 'registered_with_errors' })])).toBe(
      'registered_with_errors',
    );
  });

  test('a registered cancellation makes the move cancelled', () => {
    expect(documentState([doc({ documentType: 'cancellation', state: 'accepted' })])).toBe(
      'cancelled',
    );
  });

  test('rejected wins over invalid, invalid wins over waiting', () => {
    expect(documentState([doc({ state: 'invalid' }), doc({ state: 'rejected' })])).toBe('rejected');
    expect(documentState([doc({ state: 'invalid' }), doc()])).toBe('invalid');
  });
});

describe('moveWarning (account_move.py:97-125)', () => {
  test('registered with errors shows its errors as a warning', () => {
    expect(
      moveWarning({
        lastDocument: doc({ state: 'registered_with_errors', errors: '<p>e</p>' }),
        moveState: 'posted',
        moveVerifactuState: 'registered_with_errors',
      }),
    ).toEqual({ warning: '<p>e</p>', warningLevel: 'warning' });
  });

  test('any other error shows as danger', () => {
    expect(
      moveWarning({
        lastDocument: doc({ state: 'rejected', errors: '<p>e</p>' }),
        moveState: 'posted',
        moveVerifactuState: 'rejected',
      }),
    ).toEqual({ warning: '<p>e</p>', warningLevel: 'danger' });
  });

  test('a draft with a sent document warns about modification', () => {
    expect(
      moveWarning({
        lastDocument: doc({ state: 'accepted' }),
        moveState: 'draft',
        moveVerifactuState: 'accepted',
      }),
    ).toEqual({
      warning:
        'You are modifying a journal entry for which a Veri*Factu document has been sent to the AEAT already.',
      warningLevel: 'warning',
    });
  });

  test('a draft with a waiting document appends the waiting notice', () => {
    expect(
      moveWarning({ lastDocument: doc(), moveState: 'draft', moveVerifactuState: null }),
    ).toEqual({
      warning:
        'You are modifying a journal entry for which a Veri*Factu document is waiting to be sent.\nA Veri*Factu document is waiting to be sent as soon as possible.',
      warningLevel: 'warning',
    });
  });

  test('the waiting notice alone is info and nothing at all without a document', () => {
    expect(
      moveWarning({ lastDocument: doc(), moveState: 'posted', moveVerifactuState: null }),
    ).toEqual({
      warning: 'A Veri*Factu document is waiting to be sent as soon as possible.',
      warningLevel: 'info',
    });
    expect(
      moveWarning({ lastDocument: null, moveState: 'posted', moveVerifactuState: null }),
    ).toEqual({ warning: null, warningLevel: null });
  });
});

describe('allowsResetToDraft (account_move.py:127-139)', () => {
  test('blocked when registered, cancelled or waiting', () => {
    for (const state of ['registered_with_errors', 'accepted', 'cancelled'] as const) {
      expect(allowsResetToDraft({ moveVerifactuState: state, documentsWaiting: false })).toBe(
        false,
      );
    }
    expect(allowsResetToDraft({ moveVerifactuState: 'rejected', documentsWaiting: true })).toBe(
      false,
    );
  });

  test('allowed otherwise', () => {
    expect(allowsResetToDraft({ moveVerifactuState: 'rejected', documentsWaiting: false })).toBe(
      true,
    );
    expect(allowsResetToDraft({ moveVerifactuState: null, documentsWaiting: false })).toBe(true);
  });
});

describe('rejectedCountsByJournal (account_journal_dashboard.py:7-27)', () => {
  test('counts rejected and invalid moves per journal', () => {
    expect(
      rejectedCountsByJournal([
        { journalId: 'sale1', state: 'rejected' },
        { journalId: 'sale1', state: 'invalid' },
        { journalId: 'sale1', state: 'accepted' },
        { journalId: 'sale2', state: 'invalid' },
        { journalId: 'sale2', state: null },
      ]),
    ).toEqual({ sale1: 2, sale2: 1 });
  });
});

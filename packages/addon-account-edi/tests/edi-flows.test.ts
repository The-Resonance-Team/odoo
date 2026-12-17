import { describe, expect, test } from 'bun:test';

import {
  allowButtonDraft,
  computeCompatibleEdiIds,
  checkMoveConfiguration,
  computeEdiFormatIds,
  formatErrorMessage,
  isCompatibleWithJournal,
  isEnabledByDefaultOnJournal,
  isReadyToBeSent,
  needsWebServices,
  planAbandonCancelPostedMoves,
  planCancelPostedMoves,
  planEdiDocumentsOnCancel,
  planEdiDocumentsOnDraft,
  planEdiDocumentsOnPost,
  planEdiFormatWrite,
} from '../index';

describe('account.edi.format base decisions (account_edi_format.py:79-128)', () => {
  test('the base format is compatible with sale journals only', () => {
    expect(isCompatibleWithJournal('sale')).toBe(true);
    expect(isCompatibleWithJournal('purchase')).toBe(false);
    expect(isCompatibleWithJournal('general')).toBe(false);
  });

  test('the base format is enabled by default', () => {
    expect(isEnabledByDefaultOnJournal()).toBe(true);
  });

  test('the base format is synchronous and has no configuration error', () => {
    expect(needsWebServices()).toBe(false);
    expect(checkMoveConfiguration()).toEqual([]);
  });

  test('error messages are an escaped bullet list', () => {
    expect(formatErrorMessage('Errors:', ['a < b', 'say "hi"'])).toBe(
      'Errors:<ul><li>a &lt; b</li><li>say &#34;hi&#34;</li></ul>',
    );
  });
});

describe('account.journal EDI selections (account_journal.py:24-83)', () => {
  const documents = [
    {
      id: 'doc1',
      formatId: 'f1',
      state: 'to_send' as const,
      needsWebServices: true,
      formatDisplayName: 'UBL',
    },
    {
      id: 'doc2',
      formatId: 'f2',
      state: 'to_cancel' as const,
      needsWebServices: false,
      formatDisplayName: 'CII',
    },
    {
      id: 'doc3',
      formatId: 'f2',
      state: 'sent' as const,
      needsWebServices: false,
      formatDisplayName: 'CII',
    },
  ];

  test('removing a format with a web-service document is blocked', () => {
    const plan = planEdiFormatWrite({
      oldFormatIds: ['f1', 'f2'],
      newFormatIds: ['f2'],
      documents,
    });
    expect(plan).toEqual({
      kind: 'blocked',
      formatDisplayNames: ['UBL'],
      message: 'Cannot deactivate (UBL) on this journal because not all documents are synchronized',
    });
  });

  test('removing a format without web-service documents unlinks them', () => {
    const plan = planEdiFormatWrite({
      oldFormatIds: ['f1', 'f2'],
      newFormatIds: ['f1'],
      documents,
    });
    expect(plan).toEqual({ kind: 'unlink', documentIds: ['doc2'] });
  });

  test('no removed format is a noop', () => {
    expect(planEdiFormatWrite({ oldFormatIds: ['f1'], newFormatIds: ['f1'], documents })).toEqual({
      kind: 'noop',
    });
  });

  test('clearing the selection still runs the protection', () => {
    // Odoo's guard is truthy for a many2many clear, so the pending documents
    // are checked (doc1 needs a web service) and the write is blocked.
    expect(planEdiFormatWrite({ oldFormatIds: ['f1', 'f2'], newFormatIds: [], documents })).toEqual(
      {
        kind: 'blocked',
        formatDisplayNames: ['UBL', 'CII'],
        message:
          'Cannot deactivate (UBL, CII) on this journal because not all documents are synchronized',
      },
    );
  });

  test('compatible formats follow the journal decision', () => {
    expect(
      computeCompatibleEdiIds([
        { id: 'f1', compatibleWithJournal: true, enabledByDefaultOnJournal: true },
        { id: 'f2', compatibleWithJournal: false, enabledByDefaultOnJournal: true },
      ]),
    ).toEqual(['f1']);
  });

  test('selected formats keep defaults, current selections and protected formats', () => {
    expect(
      computeEdiFormatIds({
        formats: [
          { id: 'default', compatibleWithJournal: true, enabledByDefaultOnJournal: true },
          { id: 'current', compatibleWithJournal: true, enabledByDefaultOnJournal: false },
          { id: 'dropped', compatibleWithJournal: true, enabledByDefaultOnJournal: false },
          { id: 'incompatible', compatibleWithJournal: false, enabledByDefaultOnJournal: true },
        ],
        journalFormatIds: ['current', 'dropped', 'protected'],
        protectedFormatIds: ['protected'],
      }),
    ).toEqual(['default', 'current', 'dropped', 'protected']);
  });
});

describe('account.move EDI flow plans (account_move.py:222-341)', () => {
  test('posting plans writes for existing documents and creates missing ones', () => {
    const plan = planEdiDocumentsOnPost([
      {
        id: 'move1',
        formats: [
          { id: 'f1', applicable: true, errors: [], existingDocumentIds: ['doc1'] },
          { id: 'f2', applicable: true, errors: [], existingDocumentIds: [] },
          { id: 'f3', applicable: false, errors: ['ignored'], existingDocumentIds: [] },
        ],
      },
      {
        id: 'move2',
        formats: [{ id: 'f1', applicable: true, errors: ['missing vat'], existingDocumentIds: [] }],
      },
    ]);
    expect(plan.writes).toEqual([
      { documentId: 'doc1', values: { state: 'to_send', attachmentId: false } },
    ]);
    expect(plan.creates).toEqual([
      { moveId: 'move1', formatId: 'f2', values: { state: 'to_send' } },
    ]);
    expect(plan.errors).toEqual([{ moveId: 'move2', formatId: 'f1', messages: ['missing vat'] }]);
  });

  test('cancellation splits unsent and sent documents', () => {
    expect(
      planEdiDocumentsOnCancel([
        { id: 'a', state: 'to_send' },
        { id: 'b', state: 'sent' },
        { id: 'c', state: 'cancelled' },
      ]),
    ).toEqual({ cancelledIds: ['a', 'c'], toCancelIds: ['b'] });
  });

  test('drafting resets every document and unlinks the unsent ones', () => {
    expect(
      planEdiDocumentsOnDraft([
        { id: 'a', state: 'to_send' },
        { id: 'b', state: 'sent' },
      ]),
    ).toEqual({ resetIds: ['a', 'b'], unlinkIds: ['a'] });
  });

  test('draft is refused while the cancel button is shown', () => {
    expect(allowButtonDraft(false)).toBe(true);
    expect(allowButtonDraft(true)).toBe(false);
  });

  test('sending waits for every document to be sent', () => {
    expect(isReadyToBeSent(true, [])).toBe(true);
    expect(isReadyToBeSent(true, [{ id: 'a', state: 'to_send' }])).toBe(false);
    expect(isReadyToBeSent(false, [])).toBe(false);
  });

  test('a cancel request selects sent web-service documents with a cancel method', () => {
    const plan = planCancelPostedMoves([
      { id: 'a', moveId: 'm1', state: 'sent', needsWebServices: true, hasCancelMethod: true },
      { id: 'b', moveId: 'm1', state: 'sent', needsWebServices: false, hasCancelMethod: true },
      { id: 'c', moveId: 'm2', state: 'to_send', needsWebServices: true, hasCancelMethod: true },
      { id: 'd', moveId: 'm2', state: 'sent', needsWebServices: true, hasCancelMethod: false },
    ]);
    expect(plan.selectedIds).toEqual(['a']);
    expect(plan.moveIdsToNotify).toEqual(['m1']);
    expect(plan.values).toEqual({ state: 'to_cancel', error: false, blockingLevel: false });
  });

  test('abandoning a cancellation does not require a web service', () => {
    const plan = planAbandonCancelPostedMoves([
      { id: 'a', moveId: 'm1', state: 'to_cancel', needsWebServices: false, hasCancelMethod: true },
      { id: 'b', moveId: 'm1', state: 'sent', needsWebServices: true, hasCancelMethod: true },
    ]);
    expect(plan.selectedIds).toEqual(['a']);
    expect(plan.values).toEqual({ state: 'sent', error: false, blockingLevel: false });
  });
});

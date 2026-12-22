import { describe, expect, test } from 'bun:test';

import { planAcceptedMessages, planRefusedMessages } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_ro_edi/models/account_move.py:296-431.

describe('accepted message plan (account_move.py:296-377)', () => {
  const signature = { keySignature: 'KS', keyCertificate: 'KC', attachmentRaw: '<sig/>' };

  test('an index match deletes sent/refused documents and validates', () => {
    const plan = planAcceptedMessages(
      [
        {
          id: 'MSG1',
          idSolicitare: '501',
          answer: { signature, invoice: { name: 'INV/1' } },
        },
      ],
      [
        {
          id: 10,
          name: 'INV/1',
          index: '501',
          state: 'invoice_sent',
          documents: [
            { id: 100, state: 'invoice_sent' },
            { id: 101, state: 'invoice_refused' },
            { id: 102, state: 'invoice_validated' },
          ],
        },
      ],
    );
    expect(plan.invoiceWrites).toEqual([]);
    expect(plan.documentIdsToDelete).toEqual([100, 101]);
    expect(plan.documentsToCreate).toEqual([
      {
        invoiceId: 10,
        state: 'invoice_validated',
        keyDownload: 'MSG1',
        keySignature: 'KS',
        keyCertificate: 'KC',
        attachmentRaw: '<sig/>',
      },
    ]);
    expect(plan.acceptedInvoiceIds).toEqual([10]);
  });

  test('a name match recovers the missing index', () => {
    const plan = planAcceptedMessages(
      [{ id: 'MSG2', idSolicitare: 'BB', answer: { signature, invoice: { name: 'INV/2' } } }],
      [{ id: 11, name: 'INV/2', index: null, state: 'invoice_not_indexed' }],
    );
    expect(plan.invoiceWrites).toEqual([{ invoiceId: 11, index: 'BB', state: 'invoice_sent' }]);
    expect(plan.documentsToCreate).toHaveLength(1);
  });

  test('an errored answer for an indexed invoice is reported', () => {
    const plan = planAcceptedMessages(
      [{ id: 'MSG3', idSolicitare: 'CC', answer: { error: 'bad', invoice: { name: 'INV/3' } } }],
      [{ id: 12, name: 'INV/3', index: 'CC', state: 'invoice_sent' }],
    );
    expect(plan.invoiceWrites).toEqual([]);
    expect(plan.downloadErrors).toEqual([{ invoiceId: 12, error: 'bad' }]);
    expect(plan.documentsToCreate).toEqual([]);
  });

  test('an errored answer cannot match by name alone', () => {
    const plan = planAcceptedMessages(
      [{ id: 'MSG3', idSolicitare: 'CC', answer: { error: 'bad', invoice: { name: 'INV/3' } } }],
      [{ id: 12, name: 'INV/3', index: null, state: 'invoice_not_indexed' }],
    );
    expect(plan.invoiceWrites).toEqual([]);
    expect(plan.downloadErrors).toEqual([]);
    expect(plan.documentsToCreate).toEqual([]);
  });

  test('an unmatched message changes nothing', () => {
    const plan = planAcceptedMessages(
      [{ id: 'MSG4', idSolicitare: 'ZZ', answer: { signature, invoice: { name: 'NOPE' } } }],
      [{ id: 13, name: 'INV/4', index: '501', state: 'invoice_refused' }],
    );
    expect(plan.invoiceWrites).toEqual([]);
    expect(plan.documentsToCreate).toEqual([]);
  });

  test('two messages with the same name both validate the invoice', () => {
    const plan = planAcceptedMessages(
      [
        { id: 'M1', idSolicitare: 'A1', answer: { signature, invoice: { name: 'INV/5' } } },
        { id: 'M2', idSolicitare: 'A2', answer: { signature, invoice: { name: 'INV/5' } } },
      ],
      [{ id: 14, name: 'INV/5', index: null, state: 'invoice_not_indexed' }],
    );
    expect(plan.documentsToCreate).toHaveLength(2);
    expect(plan.invoiceWrites).toHaveLength(2);
  });
});

describe('refused message plan (account_move.py:379-431)', () => {
  test('an index match replaces the sent document with a refusal', () => {
    const plan = planRefusedMessages(
      [
        {
          id: 'MSG9',
          idSolicitare: '502',
          answer: {
            signature: { keySignature: 'KS', keyCertificate: 'KC', attachmentRaw: '<sig/>' },
            invoice: { error: 'Bad	XML' },
          },
        },
      ],
      [
        {
          id: 20,
          name: 'INV/9',
          index: '502',
          state: 'invoice_sent',
          documents: [
            { id: 200, state: 'invoice_sent' },
            { id: 201, state: 'invoice_refused' },
          ],
        },
      ],
    );
    expect(plan.documentIdsToDelete).toEqual([200]);
    expect(plan.documentsToCreate).toEqual([
      {
        invoiceId: 20,
        state: 'invoice_refused',
        message: 'BadXML',
        keyDownload: 'MSG9',
        keySignature: 'KS',
        keyCertificate: 'KC',
        attachmentRaw: '<sig/>',
      },
    ]);
    expect(plan.refusedInvoiceIds).toEqual([20]);
  });

  test('an invoice without the index is skipped', () => {
    const plan = planRefusedMessages(
      [{ id: 'M', idSolicitare: 'X', answer: { invoice: { error: 'e' } } }],
      [{ id: 21, name: 'INV', index: 'Y', state: 'invoice_sent', documents: [] }],
    );
    expect(plan.documentsToCreate).toEqual([]);
  });

  test('an errored answer is reported without a refusal document', () => {
    const plan = planRefusedMessages(
      [{ id: 'M', idSolicitare: 'X', answer: { error: 'download failed' } }],
      [{ id: 22, name: 'INV', index: 'X', state: 'invoice_sent', documents: [] }],
    );
    expect(plan.downloadErrors).toEqual([{ invoiceId: 22, error: 'download failed' }]);
    expect(plan.documentsToCreate).toEqual([]);
  });
});

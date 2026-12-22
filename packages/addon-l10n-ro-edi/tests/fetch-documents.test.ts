import { describe, expect, test } from 'bun:test';

import { HELD_REFUSAL_MESSAGE, planFetchSentDocument, shouldRefuseHeldInvoice } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_ro_edi/models/account_move.py.

describe('sent document fetch plan (account_move.py:160-242)', () => {
  const signature = {
    attachmentRaw: '<sig/>',
    keySignature: 'KS',
    keyCertificate: 'KC',
  };

  test('no SPV answer yet means waiting', () => {
    expect(planFetchSentDocument({ fetch: {} })).toEqual({
      kind: 'waiting',
      message: 'SPV has not finished processing the invoice, try again later.',
    });
  });

  test('a fetch error is reported', () => {
    expect(planFetchSentDocument({ fetch: { error: 'boom' } })).toEqual({
      kind: 'fetch-error',
      error: 'boom',
    });
  });

  test('a download error is reported', () => {
    expect(
      planFetchSentDocument({
        fetch: { keyDownload: 'DL', stateStatus: 'ok' },
        download: { error: 'connection lost' },
      }),
    ).toEqual({ kind: 'download-error', error: 'connection lost' });
  });

  test('an accepted answer validates and deletes every document', () => {
    expect(
      planFetchSentDocument({
        fetch: { keyDownload: 'DL', stateStatus: 'ok' },
        download: { signature, invoice: { name: 'INV/1' } },
      }),
    ).toEqual({
      kind: 'validated',
      document: {
        keyDownload: 'DL',
        keySignature: 'KS',
        keyCertificate: 'KC',
        attachmentRaw: '<sig/>',
        state: 'invoice_validated',
      },
      deleteAllDocuments: true,
    });
  });

  test('a refusal records the cleaned error and deletes sent documents', () => {
    expect(
      planFetchSentDocument({
        fetch: { keyDownload: 'DL', stateStatus: 'nok' },
        download: { signature, invoice: { error: 'XML	validation	failed' } },
      }),
    ).toEqual({
      kind: 'refused',
      errorMessage: 'XMLvalidationfailed',
      document: {
        keyDownload: 'DL',
        keySignature: 'KS',
        keyCertificate: 'KC',
        attachmentRaw: '<sig/>',
        state: 'invoice_refused',
        message: 'XMLvalidationfailed',
      },
      deleteDocumentStates: ['invoice_sent'],
    });
  });
});

describe('held non-indexed invoices (account_move.py:244-294)', () => {
  const created = new Date(Date.UTC(2025, 0, 1, 12, 0, 0));

  test('more than HOLDING_DAYS whole days refuses the invoice', () => {
    expect(
      shouldRefuseHeldInvoice({
        sentDocumentCreateDate: created,
        now: new Date(Date.UTC(2025, 0, 4, 12)),
      }),
    ).toBe(false);
    expect(
      shouldRefuseHeldInvoice({
        sentDocumentCreateDate: created,
        now: new Date(Date.UTC(2025, 0, 5, 12)),
      }),
    ).toBe(true);
    expect(
      shouldRefuseHeldInvoice({
        sentDocumentCreateDate: created,
        now: new Date(Date.UTC(2025, 0, 3, 12)),
        holdingDays: 1,
      }),
    ).toBe(true);
  });

  test('the refusal message is Odoo English source', () => {
    expect(HELD_REFUSAL_MESSAGE).toContain('probably been refused by the SPV');
  });
});

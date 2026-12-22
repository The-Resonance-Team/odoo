import { describe, expect, test } from 'bun:test';

import {
  extraEdiDefinition,
  isVnEdiApplicable,
  needsSinvoiceFile,
  placeholderSinvoiceAttachments,
  planSinvoiceSend,
  shouldCreateJsonAttachment,
  shouldFetchSinvoiceFiles,
  sinvoiceFileDecision,
  sinvoiceJsonFileName,
} from '../index';

// Ported from odoo-old/addons/l10n_vn_edi_viettel/models/account_move_send.py
// (Odoo 20 @ 67611077d3ee) and the send-and-print flows of test_edi.py.

describe('isVnEdiApplicable / extraEdiDefinition (account_move_send.py:12-20)', () => {
  test('only a ready-to-send invoice with credentials is applicable', () => {
    expect(isVnEdiApplicable({ invoiceState: 'ready_to_send', hasCredentials: true })).toBe(true);
    expect(isVnEdiApplicable({ invoiceState: 'sent', hasCredentials: true })).toBe(false);
    expect(isVnEdiApplicable({ invoiceState: 'ready_to_send', hasCredentials: false })).toBe(false);
    expect(isVnEdiApplicable({ invoiceState: false, hasCredentials: true })).toBe(false);
  });

  test('the extra EDI carries the Odoo label', () => {
    expect(extraEdiDefinition(true)).toEqual({ label: 'Send to SInvoice', isApplicable: true });
  });
});

describe('needsSinvoiceFile (account_move_send.py:64-67)', () => {
  test('the vn_sinvoice format needs credentials, the send extra EDI does not', () => {
    expect(
      needsSinvoiceFile({ invoiceEdiFormat: 'vn_sinvoice', hasCredentials: true, extraEdis: [] }),
    ).toBe(true);
    expect(
      needsSinvoiceFile({ invoiceEdiFormat: 'vn_sinvoice', hasCredentials: false, extraEdis: [] }),
    ).toBe(false);
    expect(
      needsSinvoiceFile({
        invoiceEdiFormat: null,
        hasCredentials: false,
        extraEdis: ['vn_sinvoice_send'],
      }),
    ).toBe(true);
    expect(
      needsSinvoiceFile({ invoiceEdiFormat: 'ubl_bis3', hasCredentials: true, extraEdis: [] }),
    ).toBe(false);
  });
});

describe('sinvoiceFileDecision (account_move_send.py:69-82)', () => {
  test('no file is generated when it is not needed or already stored', () => {
    expect(
      sinvoiceFileDecision({ needFile: false, hasExistingFile: false, configurationErrors: [] }),
    ).toEqual({ kind: 'none' });
    expect(
      sinvoiceFileDecision({ needFile: true, hasExistingFile: true, configurationErrors: [] }),
    ).toEqual({ kind: 'none' });
  });

  test('configuration errors replace generation', () => {
    expect(
      sinvoiceFileDecision({
        needFile: true,
        hasExistingFile: false,
        configurationErrors: ['no symbol'],
      }),
    ).toEqual({ kind: 'error', errors: ['no symbol'] });
  });

  test('otherwise the JSON is generated', () => {
    expect(
      sinvoiceFileDecision({ needFile: true, hasExistingFile: false, configurationErrors: [] }),
    ).toEqual({ kind: 'generate' });
  });
});

describe('planSinvoiceSend (account_move_send.py:89-118)', () => {
  test('nothing to do without the send extra EDI', () => {
    expect(
      planSinvoiceSend({ wantsSend: false, configurationErrors: [], attachmentJson: { a: 1 } }),
    ).toEqual({ kind: 'none' });
  });

  test('configuration errors win', () => {
    expect(
      planSinvoiceSend({
        wantsSend: true,
        configurationErrors: ['bad vat'],
        attachmentJson: { a: 1 },
      }),
    ).toEqual({ kind: 'error', errors: ['bad vat'] });
  });

  test('the attachment JSON is preferred over the stored file JSON', () => {
    expect(
      planSinvoiceSend({
        wantsSend: true,
        configurationErrors: [],
        attachmentJson: { a: 1 },
        fileJson: { b: 2 },
      }),
    ).toEqual({ kind: 'send', jsonData: { a: 1 } });
    expect(
      planSinvoiceSend({ wantsSend: true, configurationErrors: [], fileJson: { b: 2 } }),
    ).toEqual({ kind: 'send', jsonData: { b: 2 } });
  });

  test('without either JSON the caller regenerates it', () => {
    expect(planSinvoiceSend({ wantsSend: true, configurationErrors: [] })).toEqual({
      kind: 'regenerate',
    });
  });

  test('a falsy JSON is not sent', () => {
    expect(
      planSinvoiceSend({ wantsSend: true, configurationErrors: [], attachmentJson: null }),
    ).toEqual({ kind: 'none' });
  });
});

describe('post-render decisions (account_move_send.py:120-144)', () => {
  test('the JSON attachment is created only when missing', () => {
    expect(
      shouldCreateJsonAttachment({ hasExistingFile: false, hasJsonAttachmentData: true }),
    ).toBe(true);
    expect(shouldCreateJsonAttachment({ hasExistingFile: true, hasJsonAttachmentData: true })).toBe(
      false,
    );
    expect(
      shouldCreateJsonAttachment({ hasExistingFile: false, hasJsonAttachmentData: false }),
    ).toBe(false);
  });

  test('files are fetched only for sent invoices, unless skipped', () => {
    expect(shouldFetchSinvoiceFiles({ invoiceState: 'sent', skipFetch: false })).toBe(true);
    expect(shouldFetchSinvoiceFiles({ invoiceState: 'sent', skipFetch: true })).toBe(false);
    expect(shouldFetchSinvoiceFiles({ invoiceState: 'ready_to_send', skipFetch: false })).toBe(
      false,
    );
  });
});

describe('attachment names (account_move_send.py:36-57, 73)', () => {
  test('the JSON file name replaces slashes', () => {
    expect(sinvoiceJsonFileName('INV/2024/0001')).toBe('INV_2024_0001_sinvoice.json');
    expect(sinvoiceJsonFileName('SAJ/0001')).toBe('SAJ_0001_sinvoice.json');
  });

  test('the placeholders are named vat-symbol101', () => {
    expect(placeholderSinvoiceAttachments({ vat: '0100109106-506', symbolName: 'K24TUT' })).toEqual(
      [
        {
          id: 'placeholder_sinvoice.pdf',
          name: '0100109106-506-K24TUT101.pdf',
          mimetype: 'application/pdf',
          placeholder: true,
        },
        {
          id: 'placeholder_sinvoice.xml',
          name: '0100109106-506-K24TUT101.xml',
          mimetype: 'application/xml',
          placeholder: true,
        },
      ],
    );
  });
});

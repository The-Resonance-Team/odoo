import { describe, expect, test } from 'bun:test';

import {
  REJECTED_ZATCA_DOCUMENT_DESCRIPTION,
  governmentDocumentError,
  postedPdfMovesToCheck,
  rejectedAttachmentName,
  rejectedInvoiceDeletionError,
  rejectedZatcaDocumentError,
  validatedPdfInvoiceError,
} from '@odoo/addon-l10n-sa-edi';

// Ported from odoo-old/addons/l10n_sa_edi/models/ir_attachment.py:9-52.

describe('rejected ZATCA document (ir_attachment.py:9-18)', () => {
  const base = {
    description: REJECTED_ZATCA_DOCUMENT_DESCRIPTION,
    resModel: 'account.move',
    moveExists: true,
    moveCountryCode: 'SA',
  };

  test('an existing Saudi move blocks the unlink', () => {
    expect(rejectedZatcaDocumentError(base)).toBe(
      "You can't unlink an attachment being an EDI document refused by the government.",
    );
  });

  test('other descriptions, models, missing moves or countries are allowed', () => {
    expect(rejectedZatcaDocumentError({ ...base, description: 'other' })).toBeNull();
    expect(rejectedZatcaDocumentError({ ...base, resModel: 'account.journal' })).toBeNull();
    expect(rejectedZatcaDocumentError({ ...base, moveExists: false })).toBeNull();
    expect(rejectedZatcaDocumentError({ ...base, moveCountryCode: 'DE' })).toBeNull();
  });
});

describe('validated PDF invoices (ir_attachment.py:20-44)', () => {
  const moveId = 7;
  const documentDate = new Date('2025-01-01T10:00:00Z');
  const pdf = (overrides: Record<string, unknown> = {}) => ({
    id: 1,
    name: 'INV_1.pdf',
    resModel: 'account.move',
    resField: 'invoice_pdf_report_file',
    resId: moveId,
    createDate: new Date('2025-01-02T10:00:00Z'),
    ...overrides,
  });

  test('a PDF created after the accepted document cannot be deleted', () => {
    expect(
      validatedPdfInvoiceError({
        attachments: [pdf()],
        documentWriteDates: new Map([[moveId, documentDate]]),
      }),
    ).toBe(
      'Oops! The invoice PDF(s) are linked to a validated EDI document and cannot be deleted according to ZATCA rules: INV_1.pdf',
    );
  });

  test('an older PDF, another field or no document is allowed', () => {
    const dates = new Map([[moveId, documentDate]]);
    expect(
      validatedPdfInvoiceError({
        attachments: [pdf({ createDate: new Date('2024-12-31T10:00:00Z') })],
        documentWriteDates: dates,
      }),
    ).toBeNull();
    expect(
      validatedPdfInvoiceError({
        attachments: [pdf({ resField: 'other' })],
        documentWriteDates: dates,
      }),
    ).toBeNull();
    expect(
      validatedPdfInvoiceError({ attachments: [pdf()], documentWriteDates: new Map() }),
    ).toBeNull();
  });

  test('several restricted PDFs are listed by name', () => {
    const message = validatedPdfInvoiceError({
      attachments: [pdf(), pdf({ id: 2, name: 'INV_2.pdf' })],
      documentWriteDates: new Map([[moveId, documentDate]]),
    });
    expect(message).toContain('INV_1.pdf, INV_2.pdf');
  });
});

describe('rejected document attachment and move deletion (l10n_sa_edi_document.py:328-342, account_move.py:41-48)', () => {
  test('a rejected XML is renamed before its extension', () => {
    expect(rejectedAttachmentName('INV_1.xml')).toBe('INV_1-rejected.xml');
  });

  test('a rejected attachment blocks deletion only in a production Saudi company', () => {
    const base = {
      countryCode: 'SA',
      isProduction: true,
      attachments: [{ description: REJECTED_ZATCA_DOCUMENT_DESCRIPTION, resModel: 'account.move' }],
    };
    expect(rejectedInvoiceDeletionError(base)).toBe(
      'The Invoice(s) are linked to a validated EDI document and cannot be modified according to ZATCA rules',
    );
    expect(rejectedInvoiceDeletionError({ ...base, isProduction: false })).toBeNull();
    expect(rejectedInvoiceDeletionError({ ...base, countryCode: 'DE' })).toBeNull();
    expect(
      rejectedInvoiceDeletionError({
        ...base,
        attachments: [{ description: 'other', resModel: 'account.move' }],
      }),
    ).toBeNull();
  });
});

describe('government document and posted PDFs (ir_attachment.py:46-52)', () => {
  test('a sent ZATCA document blocks the unlink', () => {
    expect(governmentDocumentError(true)).toBe(
      "You can't unlink an attachment being a ZATCA document sent to the government",
    );
    expect(governmentDocumentError(false)).toBeNull();
  });

  test('moves with a ZATCA EDI state are excluded from the posted-PDF check', () => {
    expect(
      postedPdfMovesToCheck([
        { id: 1, l10nSaEdiState: 'accepted' },
        { id: 2, l10nSaEdiState: null },
        { id: 3 },
      ]).map((move) => move.id),
    ).toEqual([2, 3]);
  });
});

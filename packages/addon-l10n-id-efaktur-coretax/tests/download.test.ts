import { describe, expect, test } from 'bun:test';

import {
  DOCUMENT_MISMATCH_MESSAGE,
  DOCUMENT_MODEL,
  TAX_GROUP,
  attachmentFileName,
  checkDownloadCompanies,
  collectDownloadErrors,
  documentGenerationError,
  documentLinkDecision,
  documentMismatchAction,
  documentName,
  downloadAttachmentsAction,
  downloadAttachmentsUrl,
  downloadResponseKind,
  formatDownloadValidationError,
  generationMessage,
  zipFileName,
  type EfakturDownloadInput,
  type EfakturDownloadInvoice,
  type EfakturDownloadPartner,
  type EfakturTaxGroupLine,
} from '@odoo/addon-l10n-id-efaktur-coretax';

const partner: EfakturDownloadPartner = {
  name: 'Customer',
  documentType: 'TIN',
  documentNumber: null,
  vat: '1234567890123457',
  countryCode: 'ID',
};

const taxLine: EfakturTaxGroupLine = {
  displayType: 'product',
  productDisplayName: 'Product',
  taxes: [{ amount: 11, taxGroupId: TAX_GROUP.nonLuxuryGoods }],
};

const invoice: EfakturDownloadInvoice = {
  name: 'INV/1',
  state: 'posted',
  companyCountryCode: 'ID',
  moveType: 'out_invoice',
  kodeTransaksi: '04',
  addInfo07: null,
  facilityInfo07: null,
  addInfo08: null,
  facilityInfo08: null,
  hasLineTaxes: true,
  hasDownPaymentLines: false,
  hasUndistributedNegativeLine: false,
  taxGroupLines: [taxLine],
};

const validInput: EfakturDownloadInput = {
  companyVat: '1234567890123456',
  partners: [partner],
  invoices: [invoice],
};

describe('download pre-checks', () => {
  test('a valid selection has no errors', () => {
    expect(collectDownloadErrors(validInput)).toEqual([]);
  });

  test('companies are checked first and separately', () => {
    expect(checkDownloadCompanies([1, 1])).toBeNull();
    expect(checkDownloadCompanies([1])).toBeNull();
    expect(checkDownloadCompanies([1, 2])).toBe(
      'You are not allowed to generate e-Faktur document from invoices coming from different companies',
    );
  });

  test('company VAT, partner and invoice errors keep Odoo order', () => {
    expect(
      collectDownloadErrors({
        companyVat: null,
        partners: [{ ...partner, vat: null }],
        invoices: [{ ...invoice, state: 'draft', taxGroupLines: [] }],
      }),
    ).toEqual([
      "Your company's VAT hasn't been configured yet",
      "NPWP for customer Customer hasn't been filled in yet",
      'Invoice INV/1 is in draft state',
      'Invoice INV/1: need to have at least one PPN or STLG tax group.',
    ]);
  });

  test('a non-TIN customer needs a document number', () => {
    expect(
      collectDownloadErrors({
        ...validInput,
        partners: [{ ...partner, documentType: 'Passport', documentNumber: null }],
      }),
    ).toContain("Document number for customer Customer hasn't been filled in");
    expect(
      collectDownloadErrors({
        ...validInput,
        partners: [{ ...partner, documentType: 'Passport', documentNumber: 'A123456' }],
      }),
    ).toEqual([]);
  });

  test('a customer needs a country', () => {
    expect(
      collectDownloadErrors({ ...validInput, partners: [{ ...partner, countryCode: null }] }),
    ).toContain('No country is set for customer Customer');
  });

  test('invoice-level checks', () => {
    const run = (overrides: Partial<EfakturDownloadInvoice>) =>
      collectDownloadErrors({ ...validInput, invoices: [{ ...invoice, ...overrides }] });

    expect(run({ companyCountryCode: 'US' })).toContain(
      'Invoice INV/1 is not under Indonesian company',
    );
    expect(run({ moveType: 'in_invoice' })).toContain('Entry INV/1 is not an invoice');
    expect(run({ hasLineTaxes: false })).toContain('Invoice INV/1 does not contain any taxes');
    expect(run({ kodeTransaksi: '07' })).toContain(
      "Invoice INV/1 doesn't contain the Additional info and Facility Stamp yet (Kode 07)",
    );
    expect(run({ kodeTransaksi: '08' })).toContain(
      "Invoice INV/1 doesn't contain the Additional info and Facility Stamp yet (Kode 08)",
    );
    expect(run({ hasDownPaymentLines: true })).toContain(
      'Coretax e-Faktur does not support XML uploads for transactions involving down payments. Please enter these transactions manually into the Coretax system',
    );
    expect(run({ hasUndistributedNegativeLine: true })).toContain(
      'Invoice INV/1 contains a negative line that could not be distributed over the other lines, because no other line carries the same taxes or because it exceeds their total. Please align the taxes or enter this transaction manually into the Coretax system',
    );
  });

  test('code 07 with add info and facility stamp passes the stamp check', () => {
    expect(
      collectDownloadErrors({
        ...validInput,
        invoices: [
          {
            ...invoice,
            kodeTransaksi: '07',
            addInfo07: 'TD.00505',
            facilityInfo07: 'TD.01105',
            taxGroupLines: [
              {
                displayType: 'product',
                productDisplayName: 'Product',
                taxes: [{ amount: 0, taxGroupId: TAX_GROUP.zeroRated }],
              },
            ],
          },
        ],
      }),
    ).toEqual([]);
  });

  test('the validation error body prefixes the first reason', () => {
    expect(formatDownloadValidationError([])).toBeNull();
    expect(formatDownloadValidationError(['one', 'two'])).toBe(
      'Unable to download E-faktur for the following reason(s):\n - one\n - two',
    );
  });
});

describe('document linking', () => {
  test('no document creates one, an exact match downloads, anything else redirects', () => {
    expect(
      documentLinkDecision({ documentIds: [], documentInvoiceIds: [], selectedInvoiceIds: [1, 2] }),
    ).toBe('create');
    expect(
      documentLinkDecision({
        documentIds: [9],
        documentInvoiceIds: [1, 2],
        selectedInvoiceIds: [2, 1],
      }),
    ).toBe('download');
    expect(
      documentLinkDecision({
        documentIds: [9],
        documentInvoiceIds: [1, 2],
        selectedInvoiceIds: [1],
      }),
    ).toBe('redirect');
    expect(
      documentLinkDecision({
        documentIds: [9, 10],
        documentInvoiceIds: [1, 2, 3],
        selectedInvoiceIds: [1, 2],
      }),
    ).toBe('redirect');
    expect(
      documentLinkDecision({
        documentIds: [9],
        documentInvoiceIds: [1, 2, 3],
        selectedInvoiceIds: [1, 2],
      }),
    ).toBe('redirect');
  });

  test('the mismatch warning carries the document window action', () => {
    expect(DOCUMENT_MISMATCH_MESSAGE).toBe(
      'The selected invoices are partially part of one or more e-faktur documents.\n' +
        'Please download them from the e-faktur documents directly.',
    );
    expect(documentMismatchAction([5, 6])).toEqual({
      name: 'Document Mismatch',
      view_mode: 'list',
      res_model: DOCUMENT_MODEL,
      type: 'ir.actions.act_window',
      views: [
        [false, 'list'],
        [false, 'form'],
      ],
      domain: [['id', 'in', [5, 6]]],
    });
  });
});

describe('document names and export', () => {
  test('the document name lists the first and last invoice', () => {
    expect(documentName('2019-05-01', ['INV/2019/00003', 'INV/2019/00001', 'INV/2019/00002'])).toBe(
      '20190501 - Efaktur (INV/2019/00001....INV/2019/00003)',
    );
    expect(documentName('2019-05-01', ['INV/2019/00001'])).toBe(
      '20190501 - Efaktur (INV/2019/00001)',
    );
    expect(documentName('2019-05-01', [])).toBe('20190501 - Efaktur ()');
  });

  test('the attachment name is the datetime with underscores', () => {
    expect(attachmentFileName('2019-05-01 08:00:00')).toBe('efaktur_2019-05-01_08:00:00.xml');
    expect(attachmentFileName('2019-05-01T08:00:00')).toBe('efaktur_2019-05-01_08:00:00.xml');
  });

  test('the download action targets the attachments route', () => {
    expect(downloadAttachmentsUrl([3, 4])).toBe(
      '/l10n_id_efaktur_coretax/download_attachments/3,4',
    );
    expect(downloadAttachmentsAction([7])).toEqual({
      type: 'ir.actions.act_url',
      url: '/l10n_id_efaktur_coretax/download_attachments/7',
    });
  });

  test('one attachment is served raw, several are zipped', () => {
    expect(downloadResponseKind(1)).toBe('attachment');
    expect(downloadResponseKind(2)).toBe('zip');
    expect(downloadResponseKind(0)).toBe('zip');
    expect(zipFileName()).toBe('efaktur.zip');
  });

  test('document generation guards report the transaction code first', () => {
    expect(documentGenerationError([])).toBeNull();
    expect(
      documentGenerationError([
        { name: 'A', kodeTransaksi: null, moveType: 'out_invoice' },
        { name: 'B', kodeTransaksi: null, moveType: 'in_invoice' },
      ]),
    ).toEqual({
      code: 'missing_transaction_code',
      message: "Some documents don't have a transaction code: A, B",
    });
    expect(
      documentGenerationError([{ name: 'A', kodeTransaksi: '01', moveType: 'in_invoice' }]),
    ).toEqual({
      code: 'not_customer_invoice',
      message: 'Some documents are not Customer Invoices: A',
    });
    expect(
      documentGenerationError([{ name: 'A', kodeTransaksi: null, moveType: 'in_invoice' }])?.code,
    ).toBe('missing_transaction_code');
  });

  test('the chatter message depends on regeneration', () => {
    expect(generationMessage(false)).toBe('The e-Faktur report has been generated');
    expect(generationMessage(true)).toBe('The e-Faktur report has been re-generated');
  });
});

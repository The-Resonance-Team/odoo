import { describe, expect, test } from 'bun:test';

import {
  barcodeReportValues,
  batchSendGuard,
  documentSummary,
  extraEdis,
  invoiceReportName,
  invoiceSendError,
  isApplicableToMove,
  isGrEdiApplicable,
  PEPPOL_REQUIRES_MYDATA_MESSAGE,
  peppolRequiresMydata,
  prepareDefaultReversal,
} from '@odoo/addon-l10n-gr-edi';

// Ported from odoo-old/addons/l10n_gr_edi/models/account_move_send.py,
// account_move.py and wizard/account_move_reversal.py (Odoo 20).

describe('isGrEdiApplicable (account_move_send.py:8-10)', () => {
  test('follows the move send flag', () => {
    expect(isGrEdiApplicable(true)).toBe(true);
    expect(isGrEdiApplicable(false)).toBe(false);
  });
});

describe('isApplicableToMove (account_move_send.py:12-22)', () => {
  const base = {
    baseResult: true,
    method: 'peppol',
    countryCode: 'GR',
    mark: '400001',
    invoiceEdiFormat: 'ubl_gr',
    partnerPeppolEdiFormat: null,
  };

  test('a marked Greek ubl_gr invoice may send via Peppol', () => {
    expect(isApplicableToMove(base)).toBe(true);
  });

  test('a missing mark blocks the Peppol send', () => {
    expect(isApplicableToMove({ ...base, mark: null })).toBe(false);
  });

  test('the partner Peppol format is used when the move has none', () => {
    expect(
      isApplicableToMove({
        ...base,
        mark: null,
        invoiceEdiFormat: null,
        partnerPeppolEdiFormat: 'ubl_gr',
      }),
    ).toBe(false);
    expect(
      isApplicableToMove({
        ...base,
        mark: null,
        invoiceEdiFormat: null,
        partnerPeppolEdiFormat: 'ubl_bis3',
      }),
    ).toBe(true);
  });

  test('other methods, countries or a false base answer keep the base result', () => {
    expect(isApplicableToMove({ ...base, mark: null, method: 'email' })).toBe(true);
    expect(isApplicableToMove({ ...base, mark: null, countryCode: 'FR' })).toBe(true);
    expect(isApplicableToMove({ ...base, mark: null, baseResult: false })).toBe(false);
  });
});

describe('extraEdis (account_move_send.py:24-28)', () => {
  test('adds the myDATA entry and keeps the base extras', () => {
    expect(extraEdis({ peppol: { label: 'Peppol' } }, true)).toEqual({
      peppol: { label: 'Peppol' },
      gr_edi: { label: 'myDATA', is_applicable: true },
    });
  });
});

describe('peppolRequiresMydata (account_move_send.py:42-52)', () => {
  const move = {
    countryCode: 'GR',
    sendingMethods: ['peppol'],
    invoiceEdiFormat: 'ubl_gr',
    mark: null,
  };

  test('applies to an unmarked Greek ubl_gr Peppol invoice', () => {
    expect(peppolRequiresMydata([move])).toBe(true);
  });

  test('does not apply with a mark, another format, method or country', () => {
    expect(peppolRequiresMydata([{ ...move, mark: '1' }])).toBe(false);
    expect(peppolRequiresMydata([{ ...move, invoiceEdiFormat: 'ubl_bis3' }])).toBe(false);
    expect(peppolRequiresMydata([{ ...move, sendingMethods: ['email'] }])).toBe(false);
    expect(peppolRequiresMydata([{ ...move, countryCode: 'FR' }])).toBe(false);
  });

  test("the message is Odoo's warning", () => {
    expect(PEPPOL_REQUIRES_MYDATA_MESSAGE).toBe(
      'Invoice(s) are not yet sent to myDATA. First enable myDATA sending, then you can send via Peppol for B2G invoicing.',
    );
  });
});

describe('invoiceSendError (account_move_send.py:66-85)', () => {
  test('a gr_edi invoice that is not sent reports the first document message', () => {
    expect(
      invoiceSendError({
        hasGrEdi: true,
        mydataState: 'invoice_error',
        firstDocumentMessage: 'Missing tax on line 1.',
      }),
    ).toEqual({
      error_title: 'Error when sending invoice to myDATA',
      errors: ['Missing tax on line 1.'],
    });
  });

  test('a sent invoice or one without gr_edi has no error', () => {
    expect(invoiceSendError({ hasGrEdi: true, mydataState: 'invoice_sent' })).toBeNull();
    expect(invoiceSendError({ hasGrEdi: false, mydataState: 'invoice_error' })).toBeNull();
  });
});

describe('invoiceReportName (account_move.py:238-243)', () => {
  test('sent invoices use the myDATA report', () => {
    expect(invoiceReportName('invoice_sent', 'account.report_invoice_document')).toBe(
      'l10n_gr_edi.report_invoice_document',
    );
    expect(invoiceReportName('bill_sent', 'account.report_invoice_document')).toBe(
      'account.report_invoice_document',
    );
    expect(invoiceReportName(null, 'account.report_invoice_document')).toBe(
      'account.report_invoice_document',
    );
  });
});

describe('barcodeReportValues (account_move.py:245-268)', () => {
  test('builds the QR barcode URL for a sent document', () => {
    expect(
      barcodeReportValues({
        state: 'invoice_sent',
        mydataUrl: 'https://mydata.gr/qr?mark=1',
        mark: '400001',
        clsMark: null,
      }),
    ).toEqual({
      barcode_src:
        '/report/barcode/?barcode_type=QR&quiet=0&value=https%3A%2F%2Fmydata.gr%2Fqr%3Fmark%3D1&width=180&height=180',
      mydata_mark: '400001',
      mydata_cls_mark: '',
    });
  });

  test('an unsent document adds nothing', () => {
    expect(barcodeReportValues({ state: 'bill_fetched' })).toEqual({});
  });
});

describe('batchSendGuard (account_move.py:680-691)', () => {
  test('sale documents are refused', () => {
    expect(batchSendGuard([{ isSale: true, enableSendExpenseClassification: true }])).toBe(
      'You should use Send & Print wizard for sending customer invoices to myDATA.',
    );
  });

  test('moves that cannot send their classification are refused', () => {
    expect(batchSendGuard([{ isSale: false, enableSendExpenseClassification: false }])).toBe(
      'Some of the selected moves does not meet the requirements to be sent to myDATA.',
    );
  });

  test('ready bills pass', () => {
    expect(batchSendGuard([{ isSale: false, enableSendExpenseClassification: true }])).toBeNull();
  });
});

describe('documentSummary (account_move.py:114-129)', () => {
  test('the first sent or fetched document provides every value', () => {
    expect(
      documentSummary([
        { state: 'invoice_error', mydataMark: 'bad' },
        { state: 'invoice_sent', mydataMark: '400001', mydataClsMark: '400002', attachmentId: 7 },
        { state: 'bill_sent', mydataMark: 'older' },
      ]),
    ).toEqual({ state: 'invoice_sent', mark: '400001', clsMark: '400002', attachmentId: 7 });
  });

  test('only error documents clear the values', () => {
    expect(documentSummary([{ state: 'invoice_error', mydataMark: 'bad' }])).toEqual({
      state: null,
      mark: null,
      clsMark: null,
      attachmentId: null,
    });
    expect(documentSummary([])).toEqual({
      state: null,
      mark: null,
      clsMark: null,
      attachmentId: null,
    });
  });
});

describe('prepareDefaultReversal (account_move_reversal.py:8-12)', () => {
  test('a marked Greek invoice is correlated', () => {
    expect(
      prepareDefaultReversal(
        { move_type: 'out_refund' },
        { countryCode: 'GR', moveId: 3, mark: '1' },
      ),
    ).toEqual({
      move_type: 'out_refund',
      l10n_gr_edi_correlation_id: 3,
    });
  });

  test('an unmarked or non-Greek invoice keeps the base values', () => {
    expect(
      prepareDefaultReversal({ move_type: 'out_refund' }, { countryCode: 'GR', moveId: 3 }),
    ).toEqual({
      move_type: 'out_refund',
    });
    expect(
      prepareDefaultReversal(
        { move_type: 'out_refund' },
        { countryCode: 'FR', moveId: 3, mark: '1' },
      ),
    ).toEqual({ move_type: 'out_refund' });
  });
});

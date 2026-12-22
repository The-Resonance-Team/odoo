import { describe, expect, test } from 'bun:test';

import {
  computeAeInvoiceType,
  getAeMoveErrors,
  getAePaymentMeansDetails,
  getAePrecedingInvoices,
  getAePredefinedBuyerEndpoint,
  getAeUuid,
  isAeCreditNote,
  isAeForeignFiscalPosition,
  isAeSentByPeppol,
} from '@odoo/addon-l10n-ae-ubl-pint';

// Ported from odoo-old/addons/l10n_ae_ubl_pint/models/account_move.py
// (Odoo 20 @ 67611077d3ee).

describe('invoice type compute (account_move.py:122-138)', () => {
  const base = {
    isPurchaseDocument: false,
    journalIsSelfBilling: false,
    state: 'draft',
    currentInvoiceType: false as string | false,
    countryCode: 'AE',
    commercialPartnerIsCompany: true,
  };

  test('a company buyer gets a tax invoice, an individual a simplified one', () => {
    expect(computeAeInvoiceType(base)).toBe('tax');
    expect(computeAeInvoiceType({ ...base, commercialPartnerIsCompany: false })).toBe('simplified');
  });

  test('a non-AE move gets no type', () => {
    expect(computeAeInvoiceType({ ...base, countryCode: 'SA' })).toBe(false);
  });

  test('a self-billed purchase document gets none', () => {
    expect(
      computeAeInvoiceType({ ...base, isPurchaseDocument: true, journalIsSelfBilling: true }),
    ).toBe(false);
  });

  test('a posted move keeps its type', () => {
    expect(
      computeAeInvoiceType({ ...base, state: 'posted', currentInvoiceType: 'commercial' }),
    ).toBe('commercial');
  });

  test('a posted move without a type still gets one', () => {
    expect(computeAeInvoiceType({ ...base, state: 'posted', currentInvoiceType: false })).toBe(
      'tax',
    );
  });
});

describe('credit note and Peppol decisions (account_move.py:52-60, 208-211)', () => {
  test('a refund is a credit note, a self-billed vendor refund too', () => {
    expect(isAeCreditNote({ moveType: 'out_refund' })).toBe(true);
    expect(isAeCreditNote({ moveType: 'in_refund', journalIsSelfBilling: true })).toBe(true);
    expect(isAeCreditNote({ moveType: 'in_refund', journalIsSelfBilling: false })).toBe(false);
    expect(isAeCreditNote({ moveType: 'out_invoice' })).toBe(false);
  });

  test('a simplified AE sale document is not sent by Peppol', () => {
    expect(
      isAeSentByPeppol({ countryCode: 'AE', moveType: 'out_invoice', invoiceType: 'simplified' }),
    ).toBe(false);
    expect(
      isAeSentByPeppol({ countryCode: 'AE', moveType: 'out_refund', invoiceType: 'simplified' }),
    ).toBe(false);
    expect(
      isAeSentByPeppol({ countryCode: 'AE', moveType: 'out_invoice', invoiceType: 'tax' }),
    ).toBe(true);
    expect(
      isAeSentByPeppol({ countryCode: 'AE', moveType: 'in_invoice', invoiceType: 'simplified' }),
    ).toBe(true);
    expect(
      isAeSentByPeppol({ countryCode: 'SA', moveType: 'out_invoice', invoiceType: 'simplified' }),
    ).toBe(true);
  });
});

describe('foreign fiscal position (account_move.py:81-88)', () => {
  test('set and not for the UAE', () => {
    expect(isAeForeignFiscalPosition(null)).toBe(false);
    expect(isAeForeignFiscalPosition({ countryCode: 'AE' })).toBe(false);
    expect(isAeForeignFiscalPosition({ countryCode: 'SA', countryGroupCountryCodes: ['AE'] })).toBe(
      false,
    );
    expect(isAeForeignFiscalPosition({ countryCode: null, countryGroupCountryCodes: ['AE'] })).toBe(
      false,
    );
    expect(
      isAeForeignFiscalPosition({ countryCode: 'SA', countryGroupCountryCodes: ['GCC'] }),
    ).toBe(true);
    expect(isAeForeignFiscalPosition({})).toBe(true);
  });
});

describe('predefined buyer endpoint (account_move.py:95-120)', () => {
  const base = {
    isSaleDocument: true,
    transactionTypeCodes: [] as string[],
    buyerPeppolVerificationState: 'not_valid',
  };

  test('only sale documents are routed', () => {
    expect(getAePredefinedBuyerEndpoint({ ...base, isSaleDocument: false })).toBeNull();
  });

  test('Deemed Supply is always 9900000097', () => {
    expect(
      getAePredefinedBuyerEndpoint({
        ...base,
        transactionTypeCodes: ['01000000'],
        buyerPeppolVerificationState: 'valid',
      }),
    ).toBe('9900000097');
  });

  test('a buyer verified on Peppol keeps its endpoint', () => {
    expect(
      getAePredefinedBuyerEndpoint({ ...base, buyerPeppolVerificationState: 'valid' }),
    ).toBeNull();
  });

  test('Exports to a buyer not on Peppol is 9900000099', () => {
    expect(getAePredefinedBuyerEndpoint({ ...base, transactionTypeCodes: ['00000001'] })).toBe(
      '9900000099',
    );
  });

  test('any other buyer not on Peppol is 9900000098', () => {
    expect(getAePredefinedBuyerEndpoint(base)).toBe('9900000098');
    expect(getAePredefinedBuyerEndpoint({ ...base, buyerPeppolVerificationState: null })).toBe(
      '9900000098',
    );
  });
});

describe('payment means details (account_move.py:223-231)', () => {
  test('cash, bank, partner bank and none', () => {
    expect(getAePaymentMeansDetails({ journalType: 'cash' })).toEqual([10, 'In cash']);
    expect(getAePaymentMeansDetails({ journalType: 'bank' })).toEqual([30, 'Credit transfer']);
    expect(getAePaymentMeansDetails({ journalType: 'sale', hasPartnerBank: true })).toEqual([
      30,
      'Credit transfer',
    ]);
    expect(getAePaymentMeansDetails({ journalType: 'sale' })).toEqual([
      1,
      'Instrument not defined',
    ]);
    expect(getAePaymentMeansDetails({})).toEqual([1, 'Instrument not defined']);
  });
});

describe('preceding invoices (account_move.py:213-221)', () => {
  test('the named reconciled invoices come first', () => {
    expect(
      getAePrecedingInvoices({
        moveType: 'out_refund',
        reconciledInvoices: [
          { moveType: 'out_invoice', name: 'INV/1' },
          { moveType: 'out_invoice', name: '/' },
          { moveType: 'in_invoice', name: 'BILL/1' },
        ],
        reversedEntry: { moveType: 'out_invoice', name: 'INV/2' },
      }),
    ).toEqual([{ moveType: 'out_invoice', name: 'INV/1' }]);
  });

  test('the reversed entry is the fallback', () => {
    expect(
      getAePrecedingInvoices({
        moveType: 'out_refund',
        reconciledInvoices: [],
        reversedEntry: { moveType: 'out_invoice', name: 'INV/2' },
      }),
    ).toEqual([{ moveType: 'out_invoice', name: 'INV/2' }]);
  });

  test('a vendor refund looks for vendor bills', () => {
    expect(
      getAePrecedingInvoices({
        moveType: 'in_refund',
        reconciledInvoices: [{ moveType: 'in_invoice', name: 'BILL/1' }],
      }),
    ).toEqual([{ moveType: 'in_invoice', name: 'BILL/1' }]);
  });
});

describe('document uuid (account_move.py:45-50)', () => {
  test('an existing uuid is kept', () => {
    expect(getAeUuid('existing-uuid', () => 'generated')).toBe('existing-uuid');
  });

  test('a missing uuid is generated', () => {
    expect(getAeUuid(null, () => 'generated')).toBe('generated');
    expect(getAeUuid('', () => 'generated')).toBe('generated');
  });

  test('the default generator is a UUID v4', () => {
    expect(getAeUuid(null)).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });
});

describe('move errors (account_move.py:156-206)', () => {
  const base = {
    transactionTypeCodes: [] as string[],
    narrationIsEmpty: false,
    moveType: 'out_invoice',
    journalIsSelfBilling: false,
    hasPrecedingInvoices: false,
  };
  const codes = (input: Parameters<typeof getAeMoveErrors>[0]) =>
    getAeMoveErrors(input).map((error) => error.errorCode);

  test('a Free Trade Zone supply needs a Beneficiary ID', () => {
    expect(codes({ ...base, transactionTypeCodes: ['10000000'] })).toEqual([
      'l10n_ae_pint_move_beneficiary_id_missing',
    ]);
    expect(
      codes({ ...base, transactionTypeCodes: ['10000000'], beneficiaryId: '189098765401003' }),
    ).toEqual([]);
  });

  test('a Disclosed Agent Billing needs a Principal ID', () => {
    expect(codes({ ...base, transactionTypeCodes: ['00000100'] })).toEqual([
      'l10n_ae_pint_move_principal_id_missing',
    ]);
  });

  test('an Others billing frequency needs a note', () => {
    expect(codes({ ...base, billingFrequency: 'OTH', narrationIsEmpty: true })).toEqual([
      'l10n_ae_pint_move_billing_frequency_note_missing',
    ]);
    expect(codes({ ...base, billingFrequency: 'OTH', narrationIsEmpty: false })).toEqual([]);
    expect(codes({ ...base, billingFrequency: 'MTH', narrationIsEmpty: true })).toEqual([]);
  });

  test('a credit note needs a reason and a preceding invoice', () => {
    expect(codes({ ...base, moveType: 'out_refund' })).toEqual([
      'l10n_ae_pint_move_credit_note_reason_missing',
      'l10n_ae_pint_move_preceding_invoice_missing',
    ]);
  });

  test('a Volume Discount credit note needs no preceding invoice', () => {
    expect(
      codes({
        ...base,
        moveType: 'out_refund',
        creditNoteReason: 'VD',
        hasPrecedingInvoices: false,
      }),
    ).toEqual([]);
  });

  test('a reasoned credit note with a preceding invoice is valid', () => {
    expect(
      codes({
        ...base,
        moveType: 'out_refund',
        creditNoteReason: 'DL8.61.1.A',
        hasPrecedingInvoices: true,
      }),
    ).toEqual([]);
  });

  test('a self-billed vendor refund is checked as a credit note', () => {
    expect(codes({ ...base, moveType: 'in_refund', journalIsSelfBilling: true })).toContain(
      'l10n_ae_pint_move_credit_note_reason_missing',
    );
  });
});

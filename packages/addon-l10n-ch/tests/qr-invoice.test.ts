import { describe, expect, test } from 'bun:test';

import {
  determineInvoicesText,
  dispatchInvoicesToPrint,
  faultyInvoicesAction,
  isSwissInvoiceQrValid,
  planSwissQrInvoiceWizard,
  planSwissQrPrint,
} from '@odoo/addon-l10n-ch';

const QR_IBAN = 'CH21 3080 8001 2345 6782 7';
const CH_IBAN = 'CH15 3881 5158 3845 3843 7';
const QRR = '210000000003139471430009017';
const debtor = { zip: '1000', city: 'Lausanne', countryCode: 'CH' };
const bank = { accountType: 'iban', accountNumber: QR_IBAN, qrIban: null };

const invoiceQr = (overrides: Record<string, unknown> = {}) => ({
  moveType: 'out_invoice',
  state: 'posted',
  paymentReference: QRR,
  partnerBank: bank,
  debtor,
  currencyName: 'CHF',
  companyFiscalCountryCode: 'CH',
  ...overrides,
});

describe('isSwissInvoiceQrValid (account_invoice.py:18-43)', () => {
  test('a customer invoice in CHF to a Swiss debtor is valid', () => {
    expect(isSwissInvoiceQrValid(invoiceQr())).toBe(true);
  });

  test('only customer invoices qualify', () => {
    expect(isSwissInvoiceQrValid(invoiceQr({ moveType: 'in_invoice' }))).toBe(false);
  });

  test('currency and debtor country come from the QR error messages', () => {
    expect(isSwissInvoiceQrValid(invoiceQr({ currencyName: 'USD' }))).toBe(false);
    expect(isSwissInvoiceQrValid(invoiceQr({ debtor: { ...debtor, countryCode: 'FR' } }))).toBe(
      false,
    );
  });

  test('a QR-IBAN needs a posted invoice with a QR-reference', () => {
    const qrBank = { accountType: 'iban', accountNumber: QR_IBAN, qrIban: QR_IBAN };
    expect(isSwissInvoiceQrValid(invoiceQr({ partnerBank: qrBank, state: 'draft' }))).toBe(false);
    expect(
      isSwissInvoiceQrValid(
        invoiceQr({ partnerBank: qrBank, paymentReference: 'RF18539007547034' }),
      ),
    ).toBe(false);
    expect(isSwissInvoiceQrValid(invoiceQr({ partnerBank: qrBank }))).toBe(true);
  });

  test('a non-Swiss company still prints when the receivable account is a QR-IBAN', () => {
    expect(isSwissInvoiceQrValid(invoiceQr({ companyFiscalCountryCode: 'FR' }))).toBe(true);
    expect(
      isSwissInvoiceQrValid(
        invoiceQr({
          companyFiscalCountryCode: 'FR',
          partnerBank: { accountType: 'iban', accountNumber: CH_IBAN, qrIban: null },
        }),
      ),
    ).toBe(false);
  });
});

describe('dispatchInvoicesToPrint (account_invoice.py:122-127)', () => {
  test('splits on the QR validity flag', () => {
    const invoices = [{ id: 1, qrValid: true }, { id: 2, qrValid: false }, { id: 3 }];
    const dispatch = dispatchInvoicesToPrint(invoices);
    expect(dispatch.qr.map((invoice) => invoice.id)).toEqual([1]);
    expect(dispatch.classic.map((invoice) => invoice.id)).toEqual([2, 3]);
  });
});

describe('planSwissQrPrint (account_invoice.py:103-120)', () => {
  test('non-customer invoices are an error', () => {
    expect(planSwissQrPrint([{ id: 1, moveType: 'in_invoice', qrValid: true }])).toEqual({
      kind: 'error',
      message: 'Only customers invoices can be QR-printed.',
    });
  });

  test('an invalid invoice opens the wizard with every id', () => {
    expect(
      planSwissQrPrint([
        { id: 1, moveType: 'out_invoice', qrValid: true },
        { id: 2, moveType: 'out_invoice', qrValid: false },
      ]),
    ).toEqual({
      kind: 'wizard',
      name: 'Some invoices could not be printed in the QR format',
      context: { activeIds: [1, 2] },
    });
  });

  test('all valid invoices print the account report', () => {
    expect(planSwissQrPrint([{ id: 1, moveType: 'out_invoice', qrValid: true }])).toEqual({
      kind: 'report',
      report: 'account.account_invoices',
    });
  });
});

describe('determineInvoicesText (qr_invoice_wizard.py:28-36)', () => {
  test('singular, plural and zero sentences', () => {
    expect(determineInvoicesText(0, 'QR')).toBe('No invoice could be printed in the QR format.');
    expect(determineInvoicesText(1, 'QR')).toBe('One invoice could be printed in the QR format.');
    expect(determineInvoicesText(2, 'classic')).toBe(
      '2 invoices could be printed in the classic format.',
    );
  });
});

describe('planSwissQrInvoiceWizard (qr_invoice_wizard.py:24-53)', () => {
  test('refuses an empty selection', () => {
    expect(
      planSwissQrInvoiceWizard({ activeIds: [], qrCount: 0, classicCount: 0, companyCount: 1 }),
    ).toEqual({ ok: false, message: 'No invoice was found to be printed.' });
  });

  test('refuses invoices from several companies or a non-Swiss company', () => {
    const message = 'All selected invoices must belong to the same Switzerland company';
    expect(
      planSwissQrInvoiceWizard({
        activeIds: [1],
        qrCount: 1,
        classicCount: 0,
        companyCount: 2,
        companyCountryCode: 'CH',
      }),
    ).toEqual({ ok: false, message });
    expect(
      planSwissQrInvoiceWizard({
        activeIds: [1],
        qrCount: 1,
        classicCount: 0,
        companyCount: 1,
        companyCountryCode: 'FR',
      }),
    ).toEqual({ ok: false, message });
  });

  test('computes the four wizard values', () => {
    expect(
      planSwissQrInvoiceWizard({
        activeIds: [1, 2, 3],
        qrCount: 2,
        classicCount: 1,
        companyCount: 1,
        companyCountryCode: 'CH',
      }),
    ).toEqual({
      ok: true,
      values: {
        nbQrInv: 2,
        nbClassicInv: 1,
        qrInvText: '2 invoices could be printed in the QR format.',
        classicInvText: 'One invoice could be printed in the classic format.',
      },
    });
  });
});

describe('faultyInvoicesAction (qr_invoice_wizard.py:62-93)', () => {
  const base = {
    name: 'Invalid Invoices',
    type: 'ir.actions.act_window',
    resModel: 'account.move',
    context: { create: false },
  } as const;

  test('one faulty invoice opens its form', () => {
    expect(faultyInvoicesAction([5])).toEqual({ ...base, viewMode: 'form', resId: 5 });
  });

  test('several faulty invoices open a filtered list', () => {
    expect(faultyInvoicesAction([5, 6])).toEqual({
      ...base,
      viewMode: 'list',
      domain: [['id', 'in', [5, 6]]],
    });
  });
});

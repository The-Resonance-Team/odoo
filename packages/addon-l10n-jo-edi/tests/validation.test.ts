import { describe, expect, test } from 'bun:test';

import {
  joConfigErrors,
  joFieldErrors,
  joInvoicePdfDeleteError,
  joIsExemptTax,
  joValidationErrors,
  type JoFieldErrorInput,
  type JoInvoiceLineRef,
} from '@odoo/addon-l10n-jo-edi';

function validInput(): JoFieldErrorInput {
  return {
    hasPaymentMethod: true,
    invoiceType: 'local',
    taxPayerType: 'sales',
    customerVat: '54321',
    supplierVat: '8000514',
    moveType: 'out_invoice',
    hasReversedEntry: false,
    sameCurrencyAsReversed: true,
    ref: null,
    invoiceLines: [{ displayType: null, quantity: 1, priceUnit: 10, taxCount: 1 }],
    companyVat: '8000514',
    companyCountryCode: 'JO',
    companyName: 'Jordan Company',
  };
}

function line(overrides: Partial<JoInvoiceLineRef>): JoInvoiceLineRef {
  return { displayType: null, quantity: 1, priceUnit: 10, taxCount: 1, ...overrides };
}

describe('Jordan company configuration errors', () => {
  test('a complete configuration has no error', () => {
    expect(
      joConfigErrors({
        clientIdentifier: 'id',
        secretKey: 'secret',
        taxPayerType: 'sales',
        sequenceIncomeSource: '16683693',
      }),
    ).toEqual([]);
  });

  test('all missing settings collapse into one message', () => {
    expect(
      joConfigErrors({
        clientIdentifier: null,
        secretKey: '',
        taxPayerType: null,
        sequenceIncomeSource: null,
      }),
    ).toEqual([
      '"Client ID" is missing.\n"Secret Key" is missing.\n"Taxpayer Type" is missing.\n' +
        '"Sequence of Income Source" is missing. \n' +
        'To set: Configuration > Settings > Electronic Invoicing (Jordan)',
    ]);
  });

  test('only the missing settings are listed', () => {
    expect(
      joConfigErrors({
        clientIdentifier: 'id',
        secretKey: 'secret',
        taxPayerType: null,
        sequenceIncomeSource: '16683693',
      }),
    ).toEqual([
      '"Taxpayer Type" is missing. \n' +
        'To set: Configuration > Settings > Electronic Invoicing (Jordan)',
    ]);
  });

  test('validation errors are the config errors followed by the field errors', () => {
    expect(joValidationErrors(['config'], ['field1', 'field2'])).toEqual([
      'config',
      'field1',
      'field2',
    ]);
  });
});

describe('Jordan invoice field errors', () => {
  test('a complete invoice has no error', () => {
    expect(joFieldErrors(validInput())).toEqual([]);
  });

  test('every defect is listed in Odoo order', () => {
    expect(
      joFieldErrors({
        ...validInput(),
        hasPaymentMethod: false,
        invoiceType: null,
        taxPayerType: 'income',
        customerVat: 'ABC',
        supplierVat: '12-3',
        moveType: 'out_refund',
        hasReversedEntry: false,
        ref: null,
        invoiceLines: [line({ quantity: -1, taxCount: 2 })],
      }),
    ).toEqual([
      'Please select a "Payment Method" before submission.',
      'Please select an "Invoice Type" before submitting this invoice to JoFotara.',
      'JoFotara portal cannot process customer "VAT" with non-digit characters in it',
      'JoFotara portal cannot process supplier "VAT" with non-digit characters in it',
      'Please use "Reversal of" to link this credit note with an Invoice',
      'Please make sure the "Customer Reference" contains the reason for the return',
      'JoFotara portal cannot process negative quantity nor negative price on invoice lines',
      'No taxes are allowed on invoice lines for taxpayers unregistered in the sales tax',
    ]);
  });

  test('transit, foreign and freezone need a sales-tax registered company', () => {
    for (const invoiceType of ['transit', 'foreign', 'freezone']) {
      expect(
        joFieldErrors({
          ...validInput(),
          invoiceType,
          taxPayerType: 'income',
          invoiceLines: [line({ taxCount: 0 })],
        }),
      ).toEqual([
        'To issue the selected "Invoice Type", please set the "Taxpayer Type" to ' +
          '"Registered in the sales tax" by going to Accounting > Configuration > ' +
          'Settings > Electronic Invoicing (Jordan)',
      ]);
    }
    expect(
      joFieldErrors({ ...validInput(), invoiceType: 'transit', taxPayerType: 'sales' }),
    ).toEqual([]);
  });

  test('a refund with a reversed entry checks the currency instead', () => {
    expect(
      joFieldErrors({
        ...validInput(),
        moveType: 'out_refund',
        hasReversedEntry: true,
        sameCurrencyAsReversed: false,
        ref: 'reason',
      }),
    ).toEqual([
      'Please make sure the currency of the credit note is the same as the related invoice',
    ]);
  });

  test('one tax message per line according to the taxpayer type', () => {
    expect(
      joFieldErrors({
        ...validInput(),
        taxPayerType: 'sales',
        invoiceLines: [line({ taxCount: 0 }), line({ taxCount: 2 })],
      }),
    ).toEqual([
      'One general tax per invoice line is expected for taxpayers registered in the sales tax',
      'One general tax per invoice line is expected for taxpayers registered in the sales tax',
    ]);
    expect(
      joFieldErrors({
        ...validInput(),
        taxPayerType: 'special',
        invoiceLines: [line({ taxCount: 1 })],
      }),
    ).toEqual([
      'One special and one general tax per invoice line is expected for taxpayers registered in the special tax',
    ]);
  });

  test('section, subsection and note lines are ignored', () => {
    for (const displayType of ['line_section', 'line_subsection', 'line_note']) {
      expect(
        joFieldErrors({
          ...validInput(),
          invoiceLines: [line({ displayType, quantity: -5, priceUnit: -1, taxCount: 9 })],
        }),
      ).toEqual([]);
    }
  });

  test('non-digit VATs are rejected; Unicode decimal digits are accepted', () => {
    expect(joFieldErrors({ ...validInput(), customerVat: 'ABC' })).toEqual([
      'JoFotara portal cannot process customer "VAT" with non-digit characters in it',
    ]);
    expect(joFieldErrors({ ...validInput(), customerVat: '١٢٣' })).toEqual([]);
    expect(joFieldErrors({ ...validInput(), customerVat: null })).toEqual([]);
  });

  test('the company TIN and country are required and the country must be Jordan', () => {
    expect(joFieldErrors({ ...validInput(), companyVat: null, companyCountryCode: null })).toEqual([
      'Please define the following for Jordan Company: "TIN", "Country"',
    ]);
    expect(joFieldErrors({ ...validInput(), companyCountryCode: 'SA' })).toEqual([
      'Jordan Company\'s "Country" must be Jordan',
    ]);
  });
});

describe('Jordan attachment guard and exempt taxes', () => {
  test('an invoice PDF of a submitted move cannot be deleted', () => {
    const attachment = {
      resModel: 'account.move',
      hasResId: true,
      resField: 'invoice_pdf_report_file',
      moveExists: true,
      moveHasJoQr: true,
    };
    expect(joInvoicePdfDeleteError(attachment)).toBe(
      'You cannot delete this Invoice PDF as it has been submitted to JoFotara',
    );
    expect(joInvoicePdfDeleteError({ ...attachment, moveHasJoQr: false })).toBeNull();
    expect(joInvoicePdfDeleteError({ ...attachment, moveExists: false })).toBeNull();
    expect(joInvoicePdfDeleteError({ ...attachment, resField: 'other' })).toBeNull();
    expect(joInvoicePdfDeleteError({ ...attachment, resModel: 'res.partner' })).toBeNull();
    expect(joInvoicePdfDeleteError({ ...attachment, hasResId: false })).toBeNull();
  });

  test('an exempt tax is one carrying the exempt report tags', () => {
    expect(joIsExemptTax(3, [1, 3])).toBe(true);
    expect(joIsExemptTax(4, [1, 3])).toBe(false);
    expect(joIsExemptTax(4, [])).toBe(false);
  });
});

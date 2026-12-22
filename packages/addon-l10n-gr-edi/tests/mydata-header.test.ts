import { describe, expect, test } from 'bun:test';

import { addressValues, invoiceHeaderValues, paymentDetails } from '@odoo/addon-l10n-gr-edi';

// Ported from odoo-old/addons/l10n_gr_edi/models/account_move.py (Odoo 20).
// The expected header values are transcribed from
// tests/test_files/from_odoo/mydata_invoice.xml.

describe('invoiceHeaderValues (account_move.py:444-501)', () => {
  test('splits the name and keeps Odoo summary defaults (mydata_invoice.xml)', () => {
    expect(
      invoiceHeaderValues({
        name: 'INV_2024/00001',
        issueDate: '2024-01-01',
        invType: '1.1',
        currency: 'EUR',
        correlationMark: null,
        amountUntaxed: 1200,
        amountTax: 266,
        amountTotal: 1466,
      }),
    ).toEqual({
      header_series: 'INV_2024',
      header_aa: '00001',
      header_issue_date: '2024-01-01',
      header_invoice_type: '1.1',
      header_currency: 'EUR',
      header_correlate: '',
      summary_total_net_value: 1200,
      summary_total_vat_amount: 266,
      summary_total_withheld_amount: 0,
      summary_total_fees_amount: 0,
      summary_total_stamp_duty_amount: 0,
      summary_total_other_taxes_amount: 0,
      summary_total_deductions_amount: 0,
      summary_total_gross_value: 1466,
    });
  });

  test('a name without / has an empty series', () => {
    const values = invoiceHeaderValues({
      name: 'INV0001',
      issueDate: '2024-01-01',
      invType: '1.1',
      currency: 'EUR',
      amountUntaxed: 0,
      amountTax: 0,
      amountTotal: 0,
    });
    expect(values.header_series).toBe('');
    expect(values.header_aa).toBe('INV0001');
  });

  test('multiple / only split on the last part', () => {
    const values = invoiceHeaderValues({
      name: 'A/B/0002',
      issueDate: '2024-02-02',
      invType: '5.1',
      currency: 'EUR',
      correlationMark: '400001',
      amountUntaxed: 1,
      amountTax: 2,
      amountTotal: 3,
    });
    expect(values.header_series).toBe('A_B');
    expect(values.header_aa).toBe('0002');
    expect(values.header_correlate).toBe('400001');
  });
});

describe('addressValues (account_move.py:270-330)', () => {
  const company = {
    countryCode: 'GR',
    vat: 'EL047747270',
    name: 'My Greece Company',
    zip: null,
    city: null,
    branchNumber: 0,
  };
  const partner = {
    countryCode: 'GR',
    vat: 'EL047747210',
    name: 'Greek Partner',
    zip: null,
    city: null,
    branchNumber: 0,
  };

  test('a Greek issuer and counterpart only send VAT, country and branch', () => {
    expect(addressValues({ company, partner, invType: '1.1' })).toEqual({
      issuer_vat_number: '047747270',
      issuer_country: 'GR',
      issuer_branch: 0,
      issuer_name: null,
      issuer_postal_code: null,
      issuer_city: null,
      counterpart_vat: '047747210',
      counterpart_country: 'GR',
      counterpart_branch: 0,
      counterpart_name: null,
      counterpart_postal_code: null,
      counterpart_city: null,
    });
  });

  test('a non-Greek issuer adds its name, ZIP and city', () => {
    const values = addressValues({
      company: {
        countryCode: 'FR',
        vat: 'FR123',
        name: 'French Co',
        zip: '75001',
        city: 'Paris',
        branchNumber: null,
      },
      partner,
      invType: '1.1',
    });
    expect(values.issuer_name).toBe('French Co');
    expect(values.issuer_postal_code).toBe('75001');
    expect(values.issuer_city).toBe('Paris');
    expect(values.issuer_branch).toBe(0);
  });

  test('forbidden-counterpart types omit the counterpart', () => {
    const values = addressValues({ company, partner, invType: '11.1' });
    expect(values.counterpart_vat).toBeNull();
    expect(values.counterpart_country).toBeNull();
    expect(values.counterpart_branch).toBeNull();
    expect(values.counterpart_name).toBeNull();
    expect(values.counterpart_postal_code).toBeNull();
    expect(values.counterpart_city).toBeNull();
  });

  test('mandatory-counterpart types add ZIP and city even for Greek partners', () => {
    const values = addressValues({
      company,
      partner: { ...partner, zip: '10431', city: 'Athens' },
      invType: '7.1',
    });
    expect(values.counterpart_postal_code).toBe('10431');
    expect(values.counterpart_city).toBe('Athens');
  });

  test('a non-Greek counterpart adds its name, ZIP and city', () => {
    const values = addressValues({
      company,
      partner: {
        countryCode: 'FR',
        vat: 'FR123',
        name: 'French Partner',
        zip: '75002',
        city: 'Paris',
        branchNumber: 2,
      },
      invType: '1.1',
    });
    expect(values.counterpart_vat).toBe('FR123');
    expect(values.counterpart_country).toBe('FR');
    expect(values.counterpart_branch).toBe(2);
    expect(values.counterpart_name).toBe('French Partner');
    expect(values.counterpart_postal_code).toBe('75002');
    expect(values.counterpart_city).toBe('Paris');
  });

  test('VAT prefixes are removed by plain replace', () => {
    const values = addressValues({
      company: { ...company, vat: 'GR047747270' },
      partner: { ...partner, vat: 'EL047747210' },
      invType: '1.1',
    });
    expect(values.issuer_vat_number).toBe('047747270');
    expect(values.counterpart_vat).toBe('047747210');
  });
});

describe('paymentDetails (account_move.py:332-357)', () => {
  test('a mandatory type with no payment gets a zero entry', () => {
    expect(paymentDetails({ paymentMethod: null, paymentTerms: [], invType: '1.1' })).toEqual([
      { type: '1', amount: 0 },
    ]);
  });

  test('a forbidden-payment type gets nothing', () => {
    expect(paymentDetails({ paymentMethod: null, paymentTerms: [], invType: '17.3' })).toEqual([]);
  });

  test('matched debits then credits become payment entries', () => {
    expect(
      paymentDetails({
        paymentMethod: '5',
        paymentTerms: [{ matchedDebitAmounts: [1466], matchedCreditAmounts: [20] }],
        invType: '1.1',
      }),
    ).toEqual([
      { type: '5', amount: 1466 },
      { type: '5', amount: 20 },
    ]);
  });

  test('all debits of all terms come before all credits', () => {
    expect(
      paymentDetails({
        paymentMethod: null,
        paymentTerms: [
          { matchedDebitAmounts: [1], matchedCreditAmounts: [2] },
          { matchedDebitAmounts: [3], matchedCreditAmounts: [4] },
        ],
        invType: '1.1',
      }),
    ).toEqual([
      { type: '1', amount: 1 },
      { type: '1', amount: 3 },
      { type: '1', amount: 2 },
      { type: '1', amount: 4 },
    ]);
  });
});

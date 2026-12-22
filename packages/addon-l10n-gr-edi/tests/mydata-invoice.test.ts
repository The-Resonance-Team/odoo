import { describe, expect, test } from 'bun:test';

import {
  expenseClassificationXmlValues,
  invoiceDetailValues,
  invoicesXmlValues,
  invoiceXmlValues,
} from '@odoo/addon-l10n-gr-edi';

// Ported from odoo-old/addons/l10n_gr_edi/models/account_move.py:444-531
// (Odoo 20). Expected values are transcribed from
// tests/test_files/from_odoo/mydata_invoice.xml, mydata_invoice_11_2.xml and
// mydata_cls_expense.xml.

const company = {
  countryCode: 'GR',
  vat: '047747270',
  name: 'My Greece Company',
  zip: null,
  city: null,
  branchNumber: 0,
};
const partner = {
  countryCode: 'GR',
  vat: '047747210',
  name: 'Partner A',
  zip: null,
  city: null,
  branchNumber: 0,
};

describe('invoiceDetailValues (account_move.py:446-470)', () => {
  test('a taxed line carries the VAT category and amount (mydata_invoice.xml)', () => {
    expect(
      invoiceDetailValues({
        lineNo: 1,
        invType: '1.1',
        line: {
          quantity: 1,
          netValue: 1000,
          taxAmounts: [240],
          tax: { amount: 24 },
          clsCategory: 'category1_1',
          clsType: 'E3_561_001',
        },
      }),
    ).toEqual({
      line_number: 1,
      quantity: 1,
      detail_type: '',
      net_value: 1000,
      vat_amount: 240,
      vat_category: 1,
      vat_exemption_category: '',
      icls: [{ category: 'category1_1', type: 'E3_561_001', amount: 1000 }],
      ecls: [],
    });
  });

  test('a forbidden-quantity type omits the quantity (mydata_invoice_11_2.xml)', () => {
    expect(
      invoiceDetailValues({
        lineNo: 1,
        invType: '11.2',
        line: {
          quantity: 1,
          netValue: 1000,
          taxAmounts: [240],
          tax: { amount: 24 },
          clsCategory: 'category1_3',
          clsType: 'E3_561_007',
        },
      }).quantity,
    ).toBe('');
  });

  test('a zero tax gets category 7 and its exemption category', () => {
    expect(
      invoiceDetailValues({
        lineNo: 1,
        invType: '1.1',
        line: {
          quantity: 1,
          netValue: 10,
          taxAmounts: [0],
          tax: { amount: 0 },
          taxExemptionCategory: '3',
        },
      }),
    ).toMatchObject({ vat_category: 7, vat_exemption_category: '3' });
  });
});

describe('invoiceXmlValues (account_move.py:444-501)', () => {
  test('matches the invoice fixture (mydata_invoice.xml)', () => {
    expect(
      invoiceXmlValues({
        name: 'INV_2024/00001',
        issueDate: '2024-01-01',
        invType: '1.1',
        currency: 'EUR',
        amountUntaxed: 1200,
        amountTax: 266,
        amountTotal: 1466,
        company,
        partner,
        paymentMethod: '1',
        paymentTerms: [{ matchedDebitAmounts: [1466], matchedCreditAmounts: [] }],
        lines: [
          {
            quantity: 1,
            netValue: 1000,
            taxAmounts: [240],
            tax: { amount: 24 },
            clsCategory: 'category1_1',
            clsType: 'E3_561_001',
          },
          {
            quantity: 1,
            netValue: 200,
            taxAmounts: [26],
            tax: { amount: 13 },
            clsCategory: 'category1_3',
            clsType: 'E3_561_002',
          },
        ],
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
      details: [
        {
          line_number: 1,
          quantity: 1,
          detail_type: '',
          net_value: 1000,
          vat_amount: 240,
          vat_category: 1,
          vat_exemption_category: '',
          icls: [{ category: 'category1_1', type: 'E3_561_001', amount: 1000 }],
          ecls: [],
        },
        {
          line_number: 2,
          quantity: 1,
          detail_type: '',
          net_value: 200,
          vat_amount: 26,
          vat_category: 2,
          vat_exemption_category: '',
          icls: [{ category: 'category1_3', type: 'E3_561_002', amount: 200 }],
          ecls: [],
        },
      ],
      payment_details: [{ type: '1', amount: 1466 }],
      summary_icls: [
        { category: 'category1_1', type: 'E3_561_001', amount: 1000 },
        { category: 'category1_3', type: 'E3_561_002', amount: 200 },
      ],
      summary_ecls: [],
    });
  });

  test('an unpaid invoice still gets a zero payment entry', () => {
    const values = invoiceXmlValues({
      name: 'INV/1',
      issueDate: '2024-01-01',
      invType: '1.1',
      currency: 'EUR',
      amountUntaxed: 1,
      amountTax: 0,
      amountTotal: 1,
      company,
      partner,
      paymentMethod: null,
      paymentTerms: [],
      lines: [],
    });
    expect(values.payment_details).toEqual([{ type: '1', amount: 0 }]);
  });

  test('invoicesXmlValues wraps several invoices in one document', () => {
    const one = {
      name: 'A/1',
      issueDate: '2024-01-01',
      invType: '1.1',
      currency: 'EUR',
      amountUntaxed: 0,
      amountTax: 0,
      amountTotal: 0,
      company,
      partner,
      paymentTerms: [],
      lines: [],
    };
    const two = { ...one, name: 'B/2', invType: '2.1' };
    const values = invoicesXmlValues([one, two]);
    expect(values.invoice_values_list.map((v) => v.header_aa)).toEqual(['1', '2']);
    expect(values.invoice_values_list.map((v) => v.header_invoice_type)).toEqual(['1.1', '2.1']);
  });
});

describe('expenseClassificationXmlValues (account_move.py:503-531)', () => {
  test('matches the expense classification fixture (mydata_cls_expense.xml)', () => {
    expect(
      expenseClassificationXmlValues({
        mark: '400001924190891',
        lines: [
          {
            quantity: 1,
            netValue: 800,
            taxAmounts: [192],
            clsCategory: 'category2_1',
            clsType: 'E3_102_001',
          },
          {
            quantity: 1,
            netValue: 160,
            taxAmounts: [20.8],
            clsCategory: 'category2_10',
            clsType: 'E3_313_004',
          },
        ],
      }),
    ).toEqual({
      mark: '400001924190891',
      transaction_mode: '',
      details: [
        {
          line_number: 1,
          ecls: [{ category: 'category2_1', type: 'E3_102_001', amount: 800 }],
          icls: [],
        },
        {
          line_number: 2,
          ecls: [{ category: 'category2_10', type: 'E3_313_004', amount: 160 }],
          icls: [],
        },
      ],
    });
  });

  test('a missing mark is null', () => {
    expect(expenseClassificationXmlValues({ lines: [] }).mark).toBeNull();
  });
});

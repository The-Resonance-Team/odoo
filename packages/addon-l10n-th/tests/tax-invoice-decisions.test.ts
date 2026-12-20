import { describe, expect, test } from 'bun:test';

import {
  TH_RECEIPT_TAX_INVOICE_SEQUENCE_CODE,
  TH_TAX_INVOICE_SEQUENCE_CODE,
  flattenThTaxesHierarchy,
  getThMovesDomain,
  getThTaxInvoiceDocumentTitle,
  isThExigibleInvoiceLine,
  selectThTaxInvoiceSequence,
  thInvoiceReportName,
  thTaxInvoiceSequenceCode,
} from '../index';
import type { ThHierarchyTax } from '../index';

describe('TH tax invoice decisions', () => {
  const tax = (id: number, extra: Partial<ThHierarchyTax> = {}): ThHierarchyTax => ({
    id,
    amountType: 'percent',
    isWithholdingTax: false,
    taxExigibility: 'on_invoice',
    ...extra,
  });

  test('the tax hierarchy flattens group taxes recursively', () => {
    const group: ThHierarchyTax = {
      id: 1,
      amountType: 'group',
      children: [tax(2), { id: 3, amountType: 'group', children: [tax(4)] }],
      isWithholdingTax: false,
    };
    expect(flattenThTaxesHierarchy([group, tax(5)]).map((item) => item.id)).toEqual([2, 4, 5]);
  });

  test('an exigible line is a product line with a matching non-withholding tax', () => {
    expect(isThExigibleInvoiceLine({ displayType: 'product', taxes: [tax(1)] }, 'on_invoice')).toBe(
      true,
    );
    expect(isThExigibleInvoiceLine({ displayType: 'product', taxes: [tax(1)] }, 'on_payment')).toBe(
      false,
    );
    expect(
      isThExigibleInvoiceLine(
        { displayType: 'product', taxes: [tax(1, { isWithholdingTax: true })] },
        'on_invoice',
      ),
    ).toBe(false);
    expect(
      isThExigibleInvoiceLine({ displayType: 'line_note', taxes: [tax(1)] }, 'on_invoice'),
    ).toBe(false);
  });

  test('the TH moves domain ANDs the VAT-registered Thai filter', () => {
    expect(getThMovesDomain()).toEqual([
      ['country_code', '=', 'TH'],
      ['l10n_th_is_vat_registered', '=', true],
    ]);
    expect(getThMovesDomain([['move_type', 'in', ['out_invoice', 'out_receipt']]])).toEqual([
      ['country_code', '=', 'TH'],
      ['l10n_th_is_vat_registered', '=', true],
      ['move_type', 'in', ['out_invoice', 'out_receipt']],
    ]);
  });

  test('the tax invoice title follows the state and the payment link', () => {
    expect(
      getThTaxInvoiceDocumentTitle({
        taxInvoiceNumber: 'TINV/2026/00001',
        state: 'posted',
        hasPaymentMove: false,
      }),
    ).toBe('Tax Invoice TINV/2026/00001');
    expect(
      getThTaxInvoiceDocumentTitle({
        taxInvoiceNumber: 'RCT/2026/00001',
        state: 'draft',
        hasPaymentMove: true,
      }),
    ).toBe('Draft Receipt / Tax Invoice RCT/2026/00001');
    expect(
      getThTaxInvoiceDocumentTitle({
        taxInvoiceNumber: 'TINV/2026/00001',
        state: 'cancel',
        hasPaymentMove: true,
      }),
    ).toBe('Cancelled TINV/2026/00001');
    expect(
      getThTaxInvoiceDocumentTitle({
        taxInvoiceNumber: null,
        state: 'posted',
        hasPaymentMove: false,
      }),
    ).toBe('Tax Invoice False');
  });

  test('a Thai company uses its own invoice report', () => {
    expect(thInvoiceReportName('TH', 'account.report_invoice_document')).toBe(
      'l10n_th.report_invoice_document',
    );
    expect(thInvoiceReportName('VN', 'account.report_invoice_document')).toBe(
      'account.report_invoice_document',
    );
  });

  test('the sequence code depends on the payment link', () => {
    expect(thTaxInvoiceSequenceCode(false)).toBe(TH_TAX_INVOICE_SEQUENCE_CODE);
    expect(thTaxInvoiceSequenceCode(true)).toBe(TH_RECEIPT_TAX_INVOICE_SEQUENCE_CODE);
  });

  test('the sequence walk prefers the company, then its closest ancestors, then the shared one', () => {
    const sequences = [
      { id: 'shared', companyId: null, code: TH_TAX_INVOICE_SEQUENCE_CODE },
      { id: 'main', companyId: 1, code: TH_TAX_INVOICE_SEQUENCE_CODE },
      { id: 'branch', companyId: 3, code: TH_TAX_INVOICE_SEQUENCE_CODE },
      { id: 'branch-receipt', companyId: 3, code: TH_RECEIPT_TAX_INVOICE_SEQUENCE_CODE },
      { id: 'shared-receipt', companyId: null, code: TH_RECEIPT_TAX_INVOICE_SEQUENCE_CODE },
    ];
    // parent_ids is root first, the company itself last.
    expect(
      selectThTaxInvoiceSequence({
        sequences,
        sequenceCode: TH_TAX_INVOICE_SEQUENCE_CODE,
        invoiceCompanyParentIds: [1, 2, 3],
      }),
    ).toBe('branch');
    expect(
      selectThTaxInvoiceSequence({
        sequences,
        sequenceCode: TH_TAX_INVOICE_SEQUENCE_CODE,
        invoiceCompanyParentIds: [1, 2],
      }),
    ).toBe('main');
    expect(
      selectThTaxInvoiceSequence({
        sequences,
        sequenceCode: TH_RECEIPT_TAX_INVOICE_SEQUENCE_CODE,
        invoiceCompanyParentIds: [2],
      }),
    ).toBe('shared-receipt');
    expect(
      selectThTaxInvoiceSequence({
        sequences,
        sequenceCode: 'missing',
        invoiceCompanyParentIds: [1],
      }),
    ).toBeNull();
  });
});

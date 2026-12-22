import { describe, expect, test } from 'bun:test';

import {
  HR_COPY_INDICATOR,
  HR_CUSTOMIZATION_ID,
  HR_EXTENSION_NAMESPACE,
  exportHrInvoiceFilename,
  getHrDocumentNsmap,
  getHrDocumentTemplate,
  hrBillingReference,
  hrCreditNoteTypeCode,
  hrDocumentId,
  hrExtensionTemplate,
  hrInvoiceConstraints,
  hrInvoiceTypeCode,
  hrProfileId,
  splitHrIssueDateTime,
} from '@odoo/addon-l10n-hr-edi';

// Test-only escape hatch into the untyped XML node values.
function node(value: unknown): Record<string, any> {
  return value as Record<string, any>;
}

describe('CIUS HR document values', () => {
  test('the customization id is the Croatian one', () => {
    expect(HR_CUSTOMIZATION_ID).toBe(
      'urn:cen.eu:en16931:2017#compliant#urn:mfin.gov.hr:cius-2025:1.0#conformant#urn:mfin.gov.hr:ext-2025:1.0',
    );
  });

  test('the filename replaces slashes and ends in _ubl_hr.xml', () => {
    expect(exportHrInvoiceFilename('INV/2025/0001')).toBe('INV_2025_0001_ubl_hr.xml');
    expect(exportHrInvoiceFilename('INV-1')).toBe('INV-1_ubl_hr.xml');
  });

  test('the namespace map adds hrextac', () => {
    expect(getHrDocumentNsmap({ cac: 'cac-urn' })).toEqual({
      cac: 'cac-urn',
      hrextac: HR_EXTENSION_NAMESPACE,
    });
  });

  test('the extension template has the HRFISK20Data shape and is fresh each time', () => {
    const template = hrExtensionTemplate();
    expect(template).not.toBe(hrExtensionTemplate());
    const extension = node(node(template['ext:UBLExtension'])['ext:ExtensionContent']);
    const data = node(extension['hrextac:HRFISK20Data']);
    expect(Object.keys(data)).toEqual([
      'hrextac:HRObracunPDVPoNaplati',
      'hrextac:HRTaxTotal',
      'hrextac:HRLegalMonetaryTotal',
    ]);
    expect(Object.keys(node(data['hrextac:HRLegalMonetaryTotal']))).toEqual([
      'cbc:TaxExclusiveAmount',
      'hrextac:OutOfScopeOfVATAmount',
    ]);
  });

  test('the document template keeps the base and overrides ext:UBLExtensions', () => {
    const template = getHrDocumentTemplate({ 'cbc:ID': {}, 'ext:UBLExtensions': { old: {} } });
    expect(template['cbc:ID']).toEqual({});
    expect(JSON.stringify(template)).toContain('hrextac:HRFISK20Data');
    expect(JSON.stringify(template)).not.toContain('"old"');
  });

  test('the document id is the fiscalization number', () => {
    expect(hrDocumentId('1/1/1')).toBe('1/1/1');
    expect(hrDocumentId(null)).toBeNull();
    expect(hrDocumentId()).toBeNull();
  });

  test('the profile id is the process type, P99 prefixed with the custom name', () => {
    expect(hrProfileId('P99', 'Test custom process type')).toBe('P99:Test custom process type');
    expect(hrProfileId('P10')).toBe('P10');
    // Odoo interpolates the ORM value: an unset Char is False.
    expect(hrProfileId('P99', null)).toBe('P99:False');
    expect(hrProfileId(null)).toBeNull();
  });

  test('the copy indicator is always false', () => {
    expect(HR_COPY_INDICATOR).toBe('false');
  });
});

describe('CIUS HR issue date and document type codes', () => {
  test('the sending time is split into issue date and time', () => {
    expect(splitHrIssueDateTime('2025-01-02 10:11:12')).toEqual(['2025-01-02', '10:11:12']);
    expect(splitHrIssueDateTime('2025-01-02')).toEqual(['2025-01-02', '00:00:00']);
    expect(splitHrIssueDateTime(new Date('2025-01-02T10:11:12Z'))).toEqual([
      '2025-01-02',
      '10:11:12',
    ]);
  });

  test('an unsplittable value throws', () => {
    expect(() => splitHrIssueDateTime('not a datetime')).toThrow();
  });

  test('invoice type code 386 only for P4/P6 customer invoices', () => {
    expect(hrInvoiceTypeCode('P4', 'out_invoice')).toBe('386');
    expect(hrInvoiceTypeCode('P6', 'out_invoice')).toBe('386');
    expect(hrInvoiceTypeCode('P4', 'out_refund')).toBeUndefined();
    expect(hrInvoiceTypeCode('P1', 'out_invoice')).toBeUndefined();
  });

  test('credit note type codes: 386 for P4/P6, 381 for P9, 384 for P10', () => {
    expect(hrCreditNoteTypeCode('P4', 'out_refund')).toBe('386');
    expect(hrCreditNoteTypeCode('P6', 'out_refund')).toBe('386');
    expect(hrCreditNoteTypeCode('P9', 'out_refund')).toBe('381');
    expect(hrCreditNoteTypeCode('P10', 'out_refund')).toBe('384');
    expect(hrCreditNoteTypeCode('P4', 'out_invoice')).toBeUndefined();
    expect(hrCreditNoteTypeCode('P1', 'out_refund')).toBeUndefined();
  });
});

describe('CIUS HR billing reference', () => {
  test('a refund with a reversed entry references the original invoice', () => {
    expect(
      hrBillingReference({
        moveType: 'out_refund',
        reversedEntryId: 5,
        ref: 'INV/2025/0001',
        reversedInvoiceDate: '2025-01-01',
      }),
    ).toEqual([
      {
        'cac:InvoiceDocumentReference': {
          'cbc:ID': { _text: 'INV/2025/0001' },
          'cbc:IssueDate': { _text: '2025-01-01' },
        },
      },
    ]);
  });

  test('no reference for a non-refund or a refund without a reversed entry', () => {
    expect(hrBillingReference({ moveType: 'out_invoice', reversedEntryId: 5 })).toBeUndefined();
    expect(hrBillingReference({ moveType: 'out_refund', reversedEntryId: null })).toBeUndefined();
  });
});

describe('CIUS HR eRacun constraints', () => {
  const valid = {
    documentType: 'invoice',
    paymentMeans: [{ payeeAccountId: 'HR123' }],
    amountResidual: 0,
    invoiceDateDue: '2025-02-01',
    sellerEmail: 'seller@test.test',
    buyerEmail: 'buyer@test.test',
    buyerTaxSchemeCompanyIds: ['HR12345678901'],
    sellerContactName: 'Operator',
    sellerContactId: '01234567896',
  };

  test('a valid invoice has every key present and null', () => {
    expect(hrInvoiceConstraints(valid)).toEqual({
      ubl_hr_br_7_seller_email_required: null,
      ubl_hr_br_10_buyer_email_required: null,
      ubl_hr_br_s_buyer_vat_required: null,
      ubl_hr_br_37_operator_label_required: null,
      ubl_hr_br_9_operator_oib_required: null,
    });
  });

  test('whitespace in the payee account is refused', () => {
    expect(
      hrInvoiceConstraints({ ...valid, paymentMeans: [{ payeeAccountId: 'HR 123' }] }).ubl_hr_br_1,
    ).toBe('HR-BR-1: The account number must not contain whitespace characters.');
  });

  test('no payee account is not checked', () => {
    expect(
      hrInvoiceConstraints({ ...valid, paymentMeans: [{ payeeAccountId: null }] }).ubl_hr_br_1,
    ).toBeUndefined();
  });

  test('a positive residual needs a due date', () => {
    expect(
      hrInvoiceConstraints({ ...valid, amountResidual: 10, invoiceDateDue: null }).ubl_hr_br_4,
    ).toBe(
      'HR-BT-4: In the case of a positive amount due for payment (BT-115), the payment due date (BT-9) must be specified.',
    );
    expect(
      hrInvoiceConstraints({ ...valid, amountResidual: 10, invoiceDateDue: '2025-02-01' })
        .ubl_hr_br_4,
    ).toBeUndefined();
  });

  test('the required party values produce their messages', () => {
    expect(
      hrInvoiceConstraints({
        ...valid,
        sellerEmail: null,
        buyerEmail: null,
        buyerTaxSchemeCompanyIds: [null],
        sellerContactName: null,
        sellerContactId: null,
      }),
    ).toEqual({
      ubl_hr_br_7_seller_email_required: "The Seller's e-mail must be provided.",
      ubl_hr_br_10_buyer_email_required: "The Buyer's e-mail must be provided.",
      ubl_hr_br_s_buyer_vat_required:
        "The invoice must contain the Customer's VAT identification number (BT-48).",
      ubl_hr_br_37_operator_label_required:
        'The invoice must contain the Operator Label (HR-BT-4).',
      ubl_hr_br_9_operator_oib_required: 'The invoice must contain the Operator OIB (HR-BT-5).',
    });
  });

  test('the checks only run for invoices and credit notes', () => {
    expect(hrInvoiceConstraints({ ...valid, documentType: 'debit_note' })).toEqual({});
  });
});

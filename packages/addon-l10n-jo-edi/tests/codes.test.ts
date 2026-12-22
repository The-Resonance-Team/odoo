import { describe, expect, test } from 'bun:test';

import {
  JO_EDI_STATES,
  joComputedXmlUrl,
  joDraftResetValues,
  joExpectedPaymentJournalType,
  joFieldsToDetach,
  joInvoicePaymentMethodCode,
  joInvoiceReportName,
  joInvoiceScopeCode,
  joInvoiceTaxPayerTypeCode,
  joInvoiceType,
  joInvoiceTypeCode,
  joInvoiceTypeCodeName,
  joInvoiceUuid,
  joIsEdiNeeded,
  joIsLegal,
  joIsSalesRefund,
  joPostInitRounding,
  joPostState,
  joQrCodeSrc,
  joSentState,
  joShouldComputeXml,
  joShowResetToDraft,
  joXmlAttachmentName,
} from '@odoo/addon-l10n-jo-edi';

describe('Jordan move codes', () => {
  // Odoo test_jo_edi_invoice_codes._get_next_invoice_details: the three scope
  // types, cash/receivable and the three company types give the digits of
  // the InvoiceTypeCode name attribute.
  test('InvoiceTypeCode name is scope + payment + taxpayer digit', () => {
    const scopeTypes = ['local', 'export', 'development'] as const;
    const paymentMethods = ['cash', 'bank'] as const;
    const companyTypes = ['income', 'sales', 'special'] as const;
    const rows: [string, string, string, string][] = [];
    for (let t = 0; t < scopeTypes.length; t += 1) {
      for (let p = 0; p < paymentMethods.length; p += 1) {
        for (let c = 0; c < companyTypes.length; c += 1) {
          rows.push([scopeTypes[t]!, paymentMethods[p]!, companyTypes[c]!, `${t}${p + 1}${c + 1}`]);
        }
      }
    }
    expect(rows).toHaveLength(18);
    for (const [invoiceType, journalType, taxPayerType, expected] of rows) {
      expect(joInvoiceTypeCodeName({ invoiceType, journalType, taxPayerType })).toBe(expected);
    }
  });

  test('scope codes and their unset fallback', () => {
    expect(joInvoiceScopeCode('local')).toBe('0');
    expect(joInvoiceScopeCode('export')).toBe('1');
    expect(joInvoiceScopeCode('development')).toBe('2');
    expect(joInvoiceScopeCode('transit')).toBe('3');
    expect(joInvoiceScopeCode('foreign')).toBe('4');
    expect(joInvoiceScopeCode('freezone')).toBe('5');
    expect(joInvoiceScopeCode(null)).toBe('0');
    expect(joInvoiceScopeCode('unknown')).toBe('0');
  });

  test('payment method code is 1 for cash and 2 otherwise', () => {
    expect(joInvoicePaymentMethodCode('cash')).toBe('1');
    expect(joInvoicePaymentMethodCode('bank')).toBe('2');
    expect(joInvoicePaymentMethodCode(null)).toBe('2');
  });

  test('taxpayer type code and its unset fallback', () => {
    expect(joInvoiceTaxPayerTypeCode('income')).toBe('1');
    expect(joInvoiceTaxPayerTypeCode('sales')).toBe('2');
    expect(joInvoiceTaxPayerTypeCode('special')).toBe('3');
    expect(joInvoiceTaxPayerTypeCode(null)).toBe('1');
  });

  test('InvoiceTypeCode is 381 for a refund and 388 otherwise', () => {
    expect(joInvoiceTypeCode('out_refund')).toBe('381');
    expect(joInvoiceTypeCode('out_invoice')).toBe('388');
  });

  test('EDI is needed only for Jordan customer invoices and refunds', () => {
    expect(joIsEdiNeeded('JO', 'out_invoice')).toBe(true);
    expect(joIsEdiNeeded('JO', 'out_refund')).toBe(true);
    expect(joIsEdiNeeded('JO', 'in_invoice')).toBe(false);
    expect(joIsEdiNeeded('US', 'out_invoice')).toBe(false);
    expect(joIsEdiNeeded(null, 'out_invoice')).toBe(false);
  });

  test('UUID is generated once for a needed invoice', () => {
    const generate = () => '00000000-0000-4000-8000-000000000000';
    expect(joInvoiceUuid({ isNeeded: true, current: null, generate })).toBe(
      '00000000-0000-4000-8000-000000000000',
    );
    expect(joInvoiceUuid({ isNeeded: true, current: 'kept', generate })).toBe('kept');
    expect(joInvoiceUuid({ isNeeded: false, current: null, generate })).toBeNull();
    expect(joInvoiceUuid({ isNeeded: true, current: null })).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  test('invoice type follows the commercial partner country, development is preserved', () => {
    expect(
      joInvoiceType({ isNeeded: true, current: null, commercialPartnerCountryCode: 'JO' }),
    ).toBe('local');
    expect(
      joInvoiceType({ isNeeded: true, current: null, commercialPartnerCountryCode: 'SA' }),
    ).toBe('export');
    expect(
      joInvoiceType({ isNeeded: true, current: null, commercialPartnerCountryCode: null }),
    ).toBeNull();
    expect(
      joInvoiceType({
        isNeeded: true,
        current: 'development',
        commercialPartnerCountryCode: 'JO',
      }),
    ).toBe('development');
    expect(
      joInvoiceType({ isNeeded: false, current: 'transit', commercialPartnerCountryCode: 'JO' }),
    ).toBe('transit');
  });

  test('sales refund and legal invoice decisions', () => {
    expect(joIsSalesRefund('sales', 'out_refund')).toBe(true);
    expect(joIsSalesRefund('income', 'out_refund')).toBe(false);
    expect(joIsSalesRefund('sales', 'out_invoice')).toBe(false);
    expect(joIsLegal('sent', 'qr')).toBe(true);
    expect(joIsLegal('sent', null)).toBe(false);
    expect(joIsLegal('demo', 'qr')).toBe(false);
  });

  test('the Jordan report is used only for a sent invoice with its XML', () => {
    expect(joInvoiceReportName({ state: 'sent', hasXmlAttachment: true })).toBe(
      'l10n_jo_edi.report_invoice_document',
    );
    expect(joInvoiceReportName({ state: 'demo', hasXmlAttachment: true })).toBe(
      'l10n_jo_edi.report_invoice_document',
    );
    expect(joInvoiceReportName({ state: 'sent', hasXmlAttachment: false })).toBeNull();
    expect(joInvoiceReportName({ state: 'to_send', hasXmlAttachment: true })).toBeNull();
  });

  test('a company or a child partner prefers a bank journal, else cash', () => {
    expect(joExpectedPaymentJournalType({ isCompany: true, hasParent: false })).toBe('bank');
    expect(joExpectedPaymentJournalType({ isCompany: false, hasParent: true })).toBe('bank');
    expect(joExpectedPaymentJournalType({ isCompany: false, hasParent: false })).toBe('cash');
  });

  test('XML is computed only for a posted, needed invoice', () => {
    expect(joShouldComputeXml('posted', true)).toBe(true);
    expect(joShouldComputeXml('draft', true)).toBe(false);
    expect(joShouldComputeXml('posted', false)).toBe(false);
  });

  test('posting a needed invoice enters to_send, draft resets the JoFotara values', () => {
    expect(joPostState(true)).toBe('to_send');
    expect(joPostState(false)).toBeNull();
    expect(joDraftResetValues()).toEqual({ error: null, state: null, qr: null });
    expect(JO_EDI_STATES).toEqual(['to_send', 'sent', 'demo']);
  });

  test('sent state is demo in demo mode; a sent invoice cannot be reset to draft', () => {
    expect(joSentState(true)).toBe('demo');
    expect(joSentState(false)).toBe('sent');
    expect(joShowResetToDraft('sent', true)).toBe(false);
    expect(joShowResetToDraft('to_send', true)).toBe(true);
    expect(joShowResetToDraft('sent', false)).toBe(false);
  });

  test('the XML attachment file is detached on copy', () => {
    expect(joFieldsToDetach(['invoice_pdf_report_file'])).toEqual([
      'invoice_pdf_report_file',
      'l10n_jo_edi_xml_attachment_file',
    ]);
  });

  test('attachment name replaces slashes', () => {
    expect(joXmlAttachmentName('EIN/998833/0')).toBe('EIN_998833_0_edi.xml');
    expect(joXmlAttachmentName('TestEIN022')).toBe('TestEIN022_edi.xml');
  });

  test('computed XML URL and QR barcode URL', () => {
    expect(
      joComputedXmlUrl({ model: 'account.move', id: 42, filename: 'EIN_998833_0_edi.xml' }),
    ).toBe(
      '/web/content/?model=account.move&id=42&field=l10n_jo_edi_computed_xml' +
        '&filename=EIN_998833_0_edi.xml&mimetype=application%2Fxml&download=true',
    );
    expect(joQrCodeSrc('ABC+123')).toBe(
      '/report/barcode/?barcode_type=QR&quiet=0&value=ABC%2B123&width=200&height=200',
    );
    expect(joQrCodeSrc(null)).toContain('value=False');
  });

  test('the Jordan chart rounds taxes globally', () => {
    expect(joPostInitRounding('jo_standard')).toBe('round_globally');
    expect(joPostInitRounding('vn_standard')).toBeNull();
    expect(joPostInitRounding(null)).toBeNull();
  });
});

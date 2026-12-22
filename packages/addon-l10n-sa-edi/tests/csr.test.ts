import { describe, expect, test } from 'bun:test';

import {
  CERTIFICATE_TEMPLATE_OID,
  MAX_ALLOWED_CSR_VALUE_LENGTH,
  certificateTemplateName,
  csrAlternativeNames,
  csrInvoiceType,
  csrSubjectNames,
  csrVals,
  csrValueByteLength,
  validateCsrVals,
} from '@odoo/addon-l10n-sa-edi';

// Ported from odoo-old/addons/l10n_sa_edi/models/certificate.py:11-17,29-166
// and res_company.py:57-67. Test data follows tests/common.py:59-89 and the
// non-compliant company of test_edi_zatca.py:606-660.

const company = {
  countryCode: 'SA',
  name: 'SA Company Test',
  vat: '311111111111113',
  city: 'Riyadh',
  stateName: 'Riyadh',
  street: 'Al Amir Mohammed Bin Abdul Aziz Street',
  apiMode: 'sandbox',
};

const journal = { id: 5, code: 'INV', name: 'Customer Invoices' };

describe('CSR values (certificate.py:29-86)', () => {
  test('the base company fields', () => {
    const vals = csrVals({
      company,
      journal,
      industryName: 'Technology',
      releaseMajorVersion: '20.0',
    });
    expect(vals.country_name.value).toBe('SA');
    expect(vals.org_unit_name.value).toBe('3111111111');
    expect(vals.org_name.value).toBe('SA Company Test');
    expect(vals.common_name.value).toBe('INV-Customer Invoices-SA Company Test');
    expect(vals.org_id.value).toBe('311111111111113');
    expect(vals.state_name.value).toBe('Riyadh');
    expect(vals.locality_name.value).toBe('Riyadh');
    expect(vals.egs_serial.value).toBe('1-Odoo|2-20.0|3-5');
    expect(vals.org_uid.value).toBe('311111111111113');
    expect(vals.invoice_type.value).toBe('1100');
    expect(vals.location.value).toBe('Al Amir Mohammed Bin Abdul Aziz Street');
    expect(vals.industry.value).toBe('Technology');
    expect(vals.cert_tmp.name).toBe('Certificate Template Name');
  });

  test('the industry defaults to Other', () => {
    expect(csrVals({ company, journal, releaseMajorVersion: '20.0' }).industry.value).toBe('Other');
  });

  test('a parent company changes the organization unit, name and VAT', () => {
    const vals = csrVals({
      company,
      parentCompany: { name: 'Parent SA', vat: '399999999999993' },
      journal,
      releaseMajorVersion: '20.0',
    });
    expect(vals.org_unit_name).toMatchObject({ value: 'SA Company Test', name: 'Company Name' });
    expect(vals.org_name).toMatchObject({ value: 'Parent SA', name: 'Parent Company Name' });
    expect(vals.org_id).toMatchObject({ value: '399999999999993', name: 'Parent Company VAT' });
  });

  test('the invoice type flag is always 1100', () => {
    expect(csrInvoiceType()).toBe('1100');
  });
});

describe('certificate template name (certificate.py:11-15)', () => {
  test('production uses the ZATCA template with a UTF8 tag', () => {
    const bytes = certificateTemplateName('prod');
    expect(bytes[0]).toBe(0x0c);
    expect(bytes[1]).toBe('ZATCA-Code-Signing'.length);
    expect(new TextDecoder().decode(bytes.slice(2))).toBe('ZATCA-Code-Signing');
  });

  test('sandbox and preprod use the PREZATCA template with a printable tag', () => {
    for (const mode of ['sandbox', 'preprod']) {
      const bytes = certificateTemplateName(mode);
      expect(bytes[0]).toBe(0x13);
      expect(bytes[1]).toBe('PREZATCA-Code-Signing'.length);
      expect(new TextDecoder().decode(bytes.slice(2))).toBe('PREZATCA-Code-Signing');
    }
  });
});

describe('CSR value length validation (certificate.py:88-101)', () => {
  test('values up to 64 bytes pass', () => {
    expect(MAX_ALLOWED_CSR_VALUE_LENGTH).toBe(64);
    expect(validateCsrVals(csrVals({ company, journal, releaseMajorVersion: '20.0' }))).toBeNull();
  });

  test('long values are listed with the company hint', () => {
    const long = 'A'.repeat(70);
    const message = validateCsrVals(
      csrVals({
        company: { ...company, name: long, street: long },
        journal,
        releaseMajorVersion: '20.0',
      }),
    );
    expect(message).toBeDefined();
    expect(message).toContain('Please make sure the following fields are shorter than 64 bytes');
    expect(message).toContain('Company Name');
    expect(message).toContain('Street');
    expect(message).toContain('Once the journal is onboarded, please update the company name');
  });

  test('multi-byte characters count as UTF-8 bytes', () => {
    // 30 Arabic letters are 60 bytes, 40 are 80.
    expect(csrValueByteLength('م'.repeat(30))).toBe(60);
    const message = validateCsrVals(
      csrVals({
        company: { ...company, name: 'مجموعة النخبة العالمية للاستشارات الفنية' },
        journal,
        releaseMajorVersion: '20.0',
      }),
    );
    expect(message).toContain('Company Name');
  });
});

describe('CSR name attributes (certificate.py:112-144)', () => {
  const vals = csrVals({ company, journal, releaseMajorVersion: '20.0' });

  test('subject names keep Odoo order and OIDs', () => {
    expect(csrSubjectNames(vals).map((attribute) => attribute.oid)).toEqual([
      '2.5.4.6',
      '2.5.4.11',
      '2.5.4.10',
      '2.5.4.3',
      '2.5.4.97',
      '2.5.4.8',
      '2.5.4.7',
    ]);
  });

  test('alternative names keep Odoo order and OIDs', () => {
    expect(csrAlternativeNames(vals)).toEqual([
      { oid: '2.5.4.4', value: '1-Odoo|2-20.0|3-5' },
      { oid: '0.9.2342.19200300.100.1.1', value: '311111111111113' },
      { oid: '2.5.4.12', value: '1100' },
      { oid: '2.5.4.26', value: 'Al Amir Mohammed Bin Abdul Aziz Street' },
      { oid: '2.5.4.15', value: 'Other' },
    ]);
  });

  test('the certificate template extension OID', () => {
    expect(CERTIFICATE_TEMPLATE_OID).toBe('1.3.6.1.4.1.311.20.2');
  });
});

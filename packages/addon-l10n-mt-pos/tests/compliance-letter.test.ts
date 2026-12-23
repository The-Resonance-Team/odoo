import { describe, expect, test } from 'bun:test';

import {
  COMPLIANCE_LETTER_REPORT,
  MALTA_COMPANY_REQUIRED_MESSAGE,
  ODOO_MAJOR_VERSION,
  complianceLetterAction,
  complianceLetterData,
  maltaCompanyError,
  planComplianceLetter,
  type ComplianceLetterCompany,
} from '@odoo/addon-l10n-mt-pos';

// Source: odoo-old/addons/l10n_mt_pos/wizards/compliance_letter.py:5-32 and
// reports/compliance_letter_report.xml:40-48 (Odoo 20 @ 67611077d3ee). The
// addon ships no tests; the expected values are transcribed from the source.

const TODAY = { year: 2026, month: 12, day: 23 } as const;

const COMPANY: ComplianceLetterCompany = {
  countryCode: 'MT',
  name: 'Example Trading Ltd',
  vat: 'MT12345678',
  address: '18 Republic Street\nValletta VLT 1117\nMalta',
};

describe('maltaCompanyError', () => {
  test('exactly MT passes', () => {
    expect(maltaCompanyError('MT')).toBeNull();
  });

  test('another country is refused', () => {
    expect(maltaCompanyError('IT')).toBe(MALTA_COMPANY_REQUIRED_MESSAGE);
  });

  test('the comparison is case-sensitive', () => {
    expect(maltaCompanyError('mt')).toBe(MALTA_COMPANY_REQUIRED_MESSAGE);
  });

  test('no country is refused', () => {
    expect(maltaCompanyError(null)).toBe(MALTA_COMPANY_REQUIRED_MESSAGE);
    expect(maltaCompanyError(undefined)).toBe(MALTA_COMPANY_REQUIRED_MESSAGE);
    expect(maltaCompanyError('')).toBe(MALTA_COMPANY_REQUIRED_MESSAGE);
  });
});

describe('complianceLetterData', () => {
  test('maps the wizard data dict', () => {
    expect(complianceLetterData(COMPANY, TODAY)).toEqual({
      version: '20.0',
      date: 'December 23rd, 2026',
      name: 'Example Trading Ltd',
      vat: 'MT12345678',
      address: '18 Republic Street\nValletta VLT 1117\nMalta',
    });
  });

  test('an unset VAT is null like Odoo False', () => {
    expect(complianceLetterData({ ...COMPANY, vat: undefined }, TODAY).vat).toBeNull();
    expect(complianceLetterData({ ...COMPANY, vat: null }, TODAY).vat).toBeNull();
  });
});

describe('complianceLetterAction', () => {
  test('builds the report_action values', () => {
    const data = complianceLetterData(COMPANY, TODAY);
    expect(complianceLetterAction(data)).toEqual({
      context: {},
      data,
      type: 'ir.actions.report',
      report_name: 'l10n_mt_pos.report_compliance_letter_template',
      report_type: 'qweb-pdf',
      name: 'Compliance Letter',
    });
  });

  test('keeps the caller context', () => {
    const data = complianceLetterData(COMPANY, TODAY);
    expect(complianceLetterAction(data, { lang: 'en_US' }).context).toEqual({ lang: 'en_US' });
  });

  test('the report constants match the XML record', () => {
    expect(COMPLIANCE_LETTER_REPORT).toEqual({
      name: 'Compliance Letter',
      reportName: 'l10n_mt_pos.report_compliance_letter_template',
      reportType: 'qweb-pdf',
    });
  });
});

describe('planComplianceLetter', () => {
  test('a Maltese company plans the action', () => {
    const data = complianceLetterData(COMPANY, TODAY);
    expect(planComplianceLetter(COMPANY, TODAY, { lang: 'en_US' })).toEqual({
      error: null,
      data,
      action: complianceLetterAction(data, { lang: 'en_US' }),
    });
  });

  test('a non-Maltese company returns the error and no action', () => {
    expect(planComplianceLetter({ ...COMPANY, countryCode: 'IT' }, TODAY)).toEqual({
      error: MALTA_COMPANY_REQUIRED_MESSAGE,
      data: null,
      action: null,
    });
  });

  test('a company without a country returns the error', () => {
    expect(planComplianceLetter({ ...COMPANY, countryCode: null }, TODAY)).toEqual({
      error: MALTA_COMPANY_REQUIRED_MESSAGE,
      data: null,
      action: null,
    });
  });
});

test('the Odoo major version is 20.0', () => {
  expect(ODOO_MAJOR_VERSION).toBe('20.0');
});

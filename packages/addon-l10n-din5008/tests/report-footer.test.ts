import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_VAT_LABEL,
  HRB_LABEL,
  reportFooterSections,
  type BankAccountValues,
} from '../index';

const banks: BankAccountValues[] = [
  { bankName: 'Sparkasse', accountNumber: 'DE00000000000000000001', bankBic: 'SPKSDEFF' },
  { bankName: 'Volksbank', accountNumber: 'DE00000000000000000002', bankBic: 'VBANDEFF' },
  { bankName: 'Postbank', accountNumber: 'DE00000000000000000003', bankBic: 'PBNKDEFF' },
];

describe('reportFooterSections', () => {
  test('the four footer columns (din5008_report.xml:124-159)', () => {
    expect(
      reportFooterSections({
        companyDetails: '<p>ACME</p>',
        reportFooter: 'Directors: Erika',
        vat: 'DE123456789',
        vatLabel: 'USt-IdNr.',
        hrbNumber: 'HRB 12345',
        bankAccounts: banks,
      }),
    ).toEqual({
      companyDetails: '<p>ACME</p>',
      reportFooter: 'Directors: Erika',
      vatLine: { label: 'USt-IdNr.', value: 'DE123456789' },
      hrbLine: { label: HRB_LABEL, value: 'HRB 12345' },
      bankAccounts: banks.slice(0, 2),
    });
  });

  test('unset values render nothing', () => {
    expect(
      reportFooterSections({
        companyDetails: '',
        reportFooter: null,
        vat: null,
        vatLabel: 'USt-IdNr.',
        hrbNumber: '',
        bankAccounts: [],
      }),
    ).toEqual({
      companyDetails: null,
      reportFooter: null,
      vatLine: null,
      hrbLine: null,
      bankAccounts: [],
    });
    expect(reportFooterSections({}).bankAccounts).toEqual([]);
  });

  test('the VAT label falls back to Tax ID', () => {
    expect(reportFooterSections({ vat: 'DE1' }).vatLine).toEqual({
      label: DEFAULT_VAT_LABEL,
      value: 'DE1',
    });
    expect(reportFooterSections({ vat: 'DE1', vatLabel: '' }).vatLine?.label).toBe('Tax ID');
  });

  test('a forced VAT wins over the company VAT', () => {
    expect(reportFooterSections({ vat: 'DE1', forcedVat: 'DE2' }).vatLine?.value).toBe('DE2');
    expect(reportFooterSections({ vat: 'DE1', forcedVat: '' }).vatLine?.value).toBe('DE1');
  });

  test('at most two bank accounts are kept', () => {
    expect(reportFooterSections({ bankAccounts: banks }).bankAccounts).toEqual(banks.slice(0, 2));
  });
});

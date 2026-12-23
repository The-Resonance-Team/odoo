import { describe, expect, test } from 'bun:test';

import {
  fecBaseDomain,
  fecCompanyLegalData,
  fecExportTypeOnchange,
  fecExportTypeSuffix,
  fecFileName,
  fecLockDateUpdate,
  fecReportDates,
} from '@odoo/addon-l10n-fr-account';

/** odoo-old/addons/l10n_fr_account/wizard/account_fr_fec_export_wizard.py. */
describe('FEC export decisions', () => {
  test('the base domain filters company, balance, state and journals', () => {
    expect(fecBaseDomain({ companyIds: [1, 2], exportType: 'official' })).toEqual([
      ['company_id', 'in', [1, 2]],
      ['balance', '!=', 0.0],
      ['parent_state', '=', 'posted'],
    ]);
    expect(fecBaseDomain({ companyIds: [1], exportType: 'nonofficial' })).toEqual([
      ['company_id', 'in', [1]],
      ['balance', '!=', 0.0],
    ]);
    expect(
      fecBaseDomain({ companyIds: [1], exportType: 'official', excludedJournalIds: [5, 6] }),
    ).toEqual([
      ['company_id', 'in', [1]],
      ['balance', '!=', 0.0],
      ['parent_state', '=', 'posted'],
      ['journal_id', 'not in', [5, 6]],
    ]);
    expect(
      fecBaseDomain({ companyIds: [1], exportType: 'official', excludedJournalIds: [] }),
    ).toHaveLength(3);
  });

  test('legal data is empty without VAT or in DOM-TOM, the SIREN for France, else the VAT', () => {
    expect(
      fecCompanyLegalData({
        hasVat: false,
        isDomTom: false,
        countryCode: 'FR',
        vat: 'FR23334175221',
      }),
    ).toBe('');
    expect(
      fecCompanyLegalData({
        hasVat: true,
        isDomTom: true,
        countryCode: 'FR',
        vat: 'FR23334175221',
      }),
    ).toBe('');
    expect(
      fecCompanyLegalData({
        hasVat: true,
        isDomTom: false,
        countryCode: 'FR',
        vat: 'FR23334175221',
      }),
    ).toBe('334175221');
    expect(
      fecCompanyLegalData({
        hasVat: true,
        isDomTom: false,
        countryCode: 'FR',
        vat: 'FRXX123456789',
      }),
    ).toBe('FRXX123456789');
    expect(
      fecCompanyLegalData({ hasVat: true, isDomTom: false, countryCode: 'FR', vat: 'FR123' }),
    ).toBe('FR123');
    expect(
      fecCompanyLegalData({
        hasVat: true,
        isDomTom: false,
        countryCode: 'BE',
        vat: 'BE0123456789',
      }),
    ).toBe('BE0123456789');
  });

  test('the export type only changes the file suffix', () => {
    expect(fecExportTypeSuffix('official')).toBe('');
    expect(fecExportTypeSuffix('nonofficial')).toBe('-NONOFFICIAL');
  });

  test('the file name is legal data + FEC + end date + suffix', () => {
    expect(
      fecFileName({ companyLegalData: '334175221', dateTo: '2020-12-31', exportType: 'official' }),
    ).toBe('334175221FEC20201231.txt');
    expect(
      fecFileName({
        companyLegalData: '334175221',
        dateTo: '2020-12-31',
        exportType: 'nonofficial',
      }),
    ).toBe('334175221FEC20201231-NONOFFICIAL.txt');
    expect(
      fecFileName({ companyLegalData: '', dateTo: '2020-01-01', exportType: 'official' }),
    ).toBe('FEC20200101.txt');
  });

  test('the lock date is written only outside test mode and when it moves forward', () => {
    expect(
      fecLockDateUpdate({ testFile: true, currentLockDate: null, dateTo: '2020-12-31' }),
    ).toBeNull();
    expect(
      fecLockDateUpdate({ testFile: false, currentLockDate: null, dateTo: '2020-12-31' }),
    ).toBe('2020-12-31');
    expect(
      fecLockDateUpdate({ testFile: false, currentLockDate: '2020-01-01', dateTo: '2020-12-31' }),
    ).toBe('2020-12-31');
    expect(
      fecLockDateUpdate({ testFile: false, currentLockDate: '2020-12-31', dateTo: '2020-12-31' }),
    ).toBeNull();
    expect(
      fecLockDateUpdate({ testFile: false, currentLockDate: '2021-01-01', dateTo: '2020-12-31' }),
    ).toBeNull();
  });

  test('the date defaults come from the report context', () => {
    expect(
      fecReportDates({ report_dates: { date_from: '2020-01-01', date_to: '2020-12-31' } }),
    ).toEqual({
      dateFrom: '2020-01-01',
      dateTo: '2020-12-31',
    });
    expect(fecReportDates({})).toEqual({ dateFrom: null, dateTo: null });
    expect(fecReportDates({ report_dates: null })).toEqual({ dateFrom: null, dateTo: null });
  });

  test('leaving test mode forces the official export', () => {
    expect(fecExportTypeOnchange({ testFile: false, exportType: 'nonofficial' })).toBe('official');
    expect(fecExportTypeOnchange({ testFile: true, exportType: 'nonofficial' })).toBe(
      'nonofficial',
    );
    expect(fecExportTypeOnchange({ testFile: true, exportType: 'official' })).toBe('official');
  });
});

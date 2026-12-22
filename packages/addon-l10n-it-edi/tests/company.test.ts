import { describe, expect, test } from 'bun:test';
import {
  checkEcoAdminIndex,
  checkEcoIncorporated,
  checkPurchaseJournal,
  checkTaxRepresentative,
  companyExportCheck,
  ediCompany,
  TAX_SYSTEM,
} from '@odoo/addon-l10n-it-edi';

const company = {
  id: 1,
  rootId: 1,
  vat: 'IT01234560157',
  codiceFiscale: '01234560157',
  street: '1234 Test Street',
  zip: '12345',
  city: 'Prova',
  countryCode: 'IT',
  taxSystem: 'RF01',
  hasProxyUser: true,
};

describe('Italian company helpers', () => {
  test('the tax system list is Odoo’s selection', () => {
    expect(Object.keys(TAX_SYSTEM)).toEqual([
      'RF01',
      'RF02',
      'RF04',
      'RF05',
      'RF06',
      'RF07',
      'RF08',
      'RF09',
      'RF10',
      'RF11',
      'RF12',
      'RF13',
      'RF14',
      'RF15',
      'RF16',
      'RF17',
      'RF18',
      'RF19',
    ]);
    expect(TAX_SYSTEM.RF19).toBe('[RF19] Regime forfettario (art.1, c.54-89, L. 190/2014)');
  });

  test('a branch with the root VAT and codice fiscale sends as the root', () => {
    // res_company.py:195-204.
    const branch = {
      ...company,
      id: 2,
      rootId: 1,
      rootVat: company.vat,
      rootCodiceFiscale: company.codiceFiscale,
    };
    expect(ediCompany(branch)).toBe(1);
    expect(ediCompany({ ...branch, vat: 'IT09999999999' })).toBe(2);
    expect(ediCompany({ ...branch, codiceFiscale: '09999999999' })).toBe(2);
    expect(ediCompany({ ...company, rootId: 1 })).toBe(1);
  });

  test('the export check reports each missing company field', () => {
    expect(companyExportCheck([company])).toEqual({});
    expect(
      Object.keys(companyExportCheck([{ ...company, vat: false, codiceFiscale: false }])),
    ).toContain('l10n_it_edi_company_vat_codice_fiscale_missing');
    expect(
      Object.keys(companyExportCheck([{ ...company, street: false, street2: false }])),
    ).toEqual(['l10n_it_edi_company_address_missing']);
    expect(Object.keys(companyExportCheck([{ ...company, taxSystem: false }]))).toEqual([
      'l10n_it_edi_company_l10n_it_tax_system_missing',
    ]);
    expect(companyExportCheck([{ ...company, hasProxyUser: false }])).toEqual({
      l10n_it_edi_settings_l10n_it_edi_proxy_user_id: {
        message: 'You need to set the Codice Fiscale on your company.',
      },
    });
  });

  test('purchase journal needs a default account', () => {
    // res_company.py:86-91.
    expect(checkPurchaseJournal(null)).toEqual({ ok: true });
    expect(checkPurchaseJournal({ hasDefaultAccount: true })).toEqual({ ok: true });
    expect(checkPurchaseJournal({ hasDefaultAccount: false })).toEqual({
      ok: false,
      message: 'The Italian default purchase journal requires a default account.',
    });
  });

  test('economic index constraints', () => {
    // res_company.py:95-117.
    expect(checkEcoAdminIndex({ hasEcoIndex: false })).toEqual({ ok: true });
    expect(checkEcoAdminIndex({ hasEcoIndex: true })).toEqual({
      ok: false,
      message: 'All fields about the Economic and Administrative Index must be completed.',
    });
    expect(
      checkEcoAdminIndex({
        hasEcoIndex: true,
        ecoIndexOffice: 1,
        ecoIndexNumber: '123',
        ecoIndexLiquidationState: 'LN',
      }),
    ).toEqual({ ok: true });

    expect(checkEcoIncorporated({ hasEcoIndex: true, ecoIndexShareCapital: 1000 })).toEqual({
      ok: false,
      message:
        'If one of Share Capital or Sole Shareholder is present, then they must be both filled out.',
    });
    expect(
      checkEcoIncorporated({
        hasEcoIndex: true,
        ecoIndexShareCapital: 1000,
        ecoIndexSoleShareholder: 'SU',
      }),
    ).toEqual({ ok: true });
    expect(checkEcoIncorporated({ hasEcoIndex: true, ecoIndexSoleShareholder: 'NO' })).toEqual({
      ok: true,
    });
    expect(checkEcoIncorporated({ hasEcoIndex: false, ecoIndexShareCapital: 1000 })).toEqual({
      ok: true,
    });
  });

  test('tax representative constraints are skipped when not flagged', () => {
    // res_company.py:119-129.
    expect(checkTaxRepresentative({ hasTaxRepresentative: false })).toEqual({ ok: true });
    expect(checkTaxRepresentative({ hasTaxRepresentative: true })).toEqual({
      ok: false,
      message: 'You must select a tax representative.',
    });
    expect(checkTaxRepresentative({ hasTaxRepresentative: true, representative: {} })).toEqual({
      ok: false,
      message: 'Your tax representative partner must have a tax number.',
    });
    expect(
      checkTaxRepresentative({
        hasTaxRepresentative: true,
        representative: { vat: 'IT01234560157' },
      }),
    ).toEqual({ ok: false, message: 'Your tax representative partner must have a country.' });
    expect(
      checkTaxRepresentative({
        hasTaxRepresentative: true,
        representative: { vat: 'IT01234560157', countryCode: 'IT' },
      }),
    ).toEqual({ ok: true });
  });
});

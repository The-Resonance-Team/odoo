import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_UBL_CII_FORMATS_INFO,
  getPeppolEdiFormat,
  getSuggestedUblCiiEdiFormat,
  getUblCiiFormatsByCountry,
} from '@odoo/addon-account-edi-ubl-cii';
import { pintAnzEdiBuilderFormat, pintAnzFormatsInfo } from '@odoo/addon-l10n-anz-ubl-pint';

// Odoo 20 source: odoo-old/addons/l10n_anz_ubl_pint/models/res_partner.py:10-20.

describe('PINT A-NZ partner format', () => {
  test('pint_anz is added for AU and NZ, on Peppol, sequence 90', () => {
    const info = pintAnzFormatsInfo();
    expect(info.pint_anz).toEqual({ countries: ['AU', 'NZ'], onPeppol: true, sequence: 90 });
    expect(info.ubl_bis3).toEqual(DEFAULT_UBL_CII_FORMATS_INFO.ubl_bis3);
  });

  test('both AU and NZ map to ubl_a_nz and pint_anz', () => {
    const byCountry = getUblCiiFormatsByCountry(pintAnzFormatsInfo());
    expect(byCountry.AU).toEqual(['ubl_a_nz', 'pint_anz']);
    expect(byCountry.NZ).toEqual(['ubl_a_nz', 'pint_anz']);
  });

  test('sequence 90 makes pint_anz the suggested Peppol format', () => {
    const info = pintAnzFormatsInfo();
    expect(getSuggestedUblCiiEdiFormat({ info, countryCode: 'AU' })).toBe('pint_anz');
    expect(getSuggestedUblCiiEdiFormat({ info, countryCode: 'NZ' })).toBe('pint_anz');
    expect(getPeppolEdiFormat({ info, countryCode: 'AU' })).toBe('pint_anz');
  });

  test('the builder of each format', () => {
    expect(pintAnzEdiBuilderFormat('pint_anz')).toBe('account.edi.xml.pint_anz');
    expect(pintAnzEdiBuilderFormat('ubl_bis3')).toBe('account.edi.xml.ubl_bis3');
    expect(pintAnzEdiBuilderFormat('ubl_a_nz')).toBe('account.edi.xml.ubl_a_nz');
    expect(pintAnzEdiBuilderFormat('unknown')).toBeNull();
  });
});

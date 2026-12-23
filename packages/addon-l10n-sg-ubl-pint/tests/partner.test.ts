import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_UBL_CII_FORMATS_INFO,
  getSuggestedPeppolEdiFormat,
  getSuggestedUblCiiEdiFormat,
} from '@odoo/addon-account-edi-ubl-cii';
import { pintSgEdiBuilderFormat, pintSgFormatsInfo } from '@odoo/addon-l10n-sg-ubl-pint';

// Odoo 20 source: odoo-old/addons/l10n_sg_ubl_pint/models/res_partner.py:10-20.

describe('PINT SG partner formats', () => {
  test('pint_sg maps to the PINT SG builder', () => {
    expect(pintSgEdiBuilderFormat('pint_sg')).toBe('account.edi.xml.pint_sg');
  });

  test('other formats keep the UBL/CII builder', () => {
    expect(pintSgEdiBuilderFormat('ubl_bis3')).toBe('account.edi.xml.ubl_bis3');
    expect(pintSgEdiBuilderFormat('ubl_sg')).toBe('account.edi.xml.ubl_sg');
    expect(pintSgEdiBuilderFormat('xrechnung')).toBe('account.edi.xml.ubl_de');
    expect(pintSgEdiBuilderFormat('unknown')).toBeNull();
  });

  test('pint_sg is added for SG, on Peppol, with sequence 90', () => {
    const info = pintSgFormatsInfo();
    expect(info['pint_sg']).toEqual({ countries: ['SG'], onPeppol: true, sequence: 90 });
    expect(info['ubl_sg']).toEqual(DEFAULT_UBL_CII_FORMATS_INFO['ubl_sg']);
  });

  test('pint_sg has priority over the UBL SG format', () => {
    const info = pintSgFormatsInfo();
    expect(getSuggestedUblCiiEdiFormat({ info, countryCode: 'SG' })).toBe('pint_sg');
    expect(getSuggestedPeppolEdiFormat({ info, countryCode: 'SG' })).toBe('pint_sg');
  });

  test('another country keeps its suggestion', () => {
    const info = pintSgFormatsInfo();
    expect(getSuggestedUblCiiEdiFormat({ info, countryCode: 'MY' })).toBeNull();
    expect(getSuggestedPeppolEdiFormat({ info, countryCode: 'MY' })).toBe('ubl_bis3');
    expect(getSuggestedUblCiiEdiFormat({ info, countryCode: 'NL' })).toBe('nlcius');
  });

  test('the base map is not mutated', () => {
    const base = { ...DEFAULT_UBL_CII_FORMATS_INFO };
    pintSgFormatsInfo(base);
    expect(base).not.toHaveProperty('pint_sg');
  });
});

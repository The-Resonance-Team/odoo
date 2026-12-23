import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_UBL_CII_FORMATS_INFO,
  getSuggestedPeppolEdiFormat,
} from '@odoo/addon-account-edi-ubl-cii';
import { pintMyEdiBuilderFormat, pintMyFormatsInfo } from '@odoo/addon-l10n-my-ubl-pint';

// Odoo 20 source: odoo-old/addons/l10n_my_ubl_pint/models/res_partner.py:18-28.

describe('PINT MY partner formats', () => {
  test('pint_my maps to the PINT MY builder', () => {
    expect(pintMyEdiBuilderFormat('pint_my')).toBe('account.edi.xml.pint_my');
  });

  test('other formats keep the UBL/CII builder', () => {
    expect(pintMyEdiBuilderFormat('ubl_bis3')).toBe('account.edi.xml.ubl_bis3');
    expect(pintMyEdiBuilderFormat('xrechnung')).toBe('account.edi.xml.ubl_de');
    expect(pintMyEdiBuilderFormat('unknown')).toBeNull();
  });

  test('pint_my is added for MY, on Peppol, without a sequence', () => {
    const info = pintMyFormatsInfo();
    expect(info['pint_my']).toEqual({ countries: ['MY'], onPeppol: true });
    expect(info['ubl_bis3']).toBe(DEFAULT_UBL_CII_FORMATS_INFO['ubl_bis3']);
  });

  test('a MY partner suggests the PINT MY Peppol format', () => {
    expect(getSuggestedPeppolEdiFormat({ info: pintMyFormatsInfo(), countryCode: 'MY' })).toBe(
      'pint_my',
    );
  });

  test('the base map is not mutated', () => {
    const base = { ...DEFAULT_UBL_CII_FORMATS_INFO };
    pintMyFormatsInfo(base);
    expect(base).not.toHaveProperty('pint_my');
  });
});

import { describe, expect, test } from 'bun:test';

import { getAeEdiBuilder, getAeFormatsInfo } from '@odoo/addon-l10n-ae-ubl-pint';

// Ported from odoo-old/addons/l10n_ae_ubl_pint/models/res_partner.py:50-60
// (Odoo 20 @ 67611077d3ee).

describe('partner format decisions (res_partner.py:50-60)', () => {
  test('pint_ae selects the PINT AE builder', () => {
    expect(getAeEdiBuilder('pint_ae', 'account.edi.xml.ubl_bis3')).toBe('account.edi.xml.pint_ae');
  });

  test('another format keeps the parent builder', () => {
    expect(getAeEdiBuilder('ubl_bis3', 'account.edi.xml.ubl_bis3')).toBe(
      'account.edi.xml.ubl_bis3',
    );
    expect(getAeEdiBuilder(null, 'account.edi.xml.ubl_20')).toBe('account.edi.xml.ubl_20');
  });

  test('pint_ae is added for AE on Peppol', () => {
    expect(getAeFormatsInfo({ ubl_bis3: { countries: ['AE'], onPeppol: true } })).toEqual({
      ubl_bis3: { countries: ['AE'], onPeppol: true },
      pint_ae: { countries: ['AE'], onPeppol: true },
    });
  });

  test('the input map is not mutated', () => {
    const input = { ubl_bis3: { countries: ['AE'] } };
    getAeFormatsInfo(input);
    expect(input).toEqual({ ubl_bis3: { countries: ['AE'] } });
  });
});

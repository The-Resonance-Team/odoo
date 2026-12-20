import { describe, expect, test } from 'bun:test';

import {
  EE_TAXES,
  eeFiscalPosition,
  eeFiscalPositionAccountMap,
  eeFiscalPositionTaxMap,
  eeTaxesForFiscalPosition,
} from '@odoo/addon-l10n-ee';

describe('EE fiscal positions', () => {
  test('the EU intra-community position maps EE sales accounts', () => {
    expect(eeFiscalPosition('afpt_eu_ic')?.name.en_US).toBe('EU Intra-Community');
    expect(eeFiscalPositionAccountMap('afpt_eu_ic')).toEqual([
      { srcXmlid: 'l10n_ee_40000', destXmlid: 'l10n_ee_40100' },
      { srcXmlid: 'l10n_ee_40001', destXmlid: 'l10n_ee_40101' },
      { srcXmlid: 'l10n_ee_4001', destXmlid: 'l10n_ee_4011' },
    ]);
    expect(eeFiscalPositionAccountMap('afpt_national')).toEqual([]);
    expect(eeFiscalPosition('missing')).toBeUndefined();
  });

  test('the tax map is derived from the taxes in the position', () => {
    const map = eeFiscalPositionTaxMap('afpt_eu_ic');
    const members = eeTaxesForFiscalPosition('afpt_eu_ic');
    expect(members).toHaveLength(9);
    expect(map).toHaveLength(members.reduce((n, tax) => n + tax.originalTaxXmlids.length, 0));
    expect(map).toContainEqual({
      fromTaxXmlid: 'l10n_ee_vat_out_24_g',
      toTaxXmlid: 'l10n_ee_vat_out_0_eu_g',
    });
    expect(map).toContainEqual({
      fromTaxXmlid: 'l10n_ee_vat_out_24_s',
      toTaxXmlid: 'l10n_ee_vat_out_0_eu_s',
    });
  });

  test('every mapped tax exists in the bundle', () => {
    const known = new Set(EE_TAXES.map((t) => t.xmlid));
    for (const entry of eeFiscalPositionTaxMap('afpt_eu_ic')) {
      expect(known.has(entry.fromTaxXmlid)).toBe(true);
      expect(known.has(entry.toTaxXmlid)).toBe(true);
    }
  });
});

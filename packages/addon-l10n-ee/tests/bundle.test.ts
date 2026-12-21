import { describe, expect, test } from 'bun:test';

import {
  EE_ACCOUNTS,
  EE_COUNTS,
  EE_FISCAL_POSITIONS,
  EE_TAG_NAMES,
  EE_TAXES,
  EE_TAX_GROUPS,
} from '@odoo/addon-l10n-ee';

describe('EE bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 212 accounts, 7 groups, 4 positions, 62 taxes, 290 lines, 34 tags', () => {
    expect(EE_ACCOUNTS).toHaveLength(212);
    expect(EE_TAX_GROUPS).toHaveLength(7);
    expect(EE_FISCAL_POSITIONS).toHaveLength(4);
    expect(EE_FISCAL_POSITIONS.reduce((n, f) => n + f.accountMappings.length, 0)).toBe(6);
    expect(EE_TAXES).toHaveLength(62);
    expect(EE_TAXES.every((t) => t.amountType === 'percent')).toBe(true);
    const lines = EE_TAXES.flatMap((t) => t.repartitionLines);
    expect(lines).toHaveLength(290);
    expect(EE_TAG_NAMES).toHaveLength(34);
    expect(EE_COUNTS.repartitionLines).toBe(290);
  });

  test('tag names are exactly the distinct tags used by repartition lines', () => {
    const distinct = new Set(
      EE_TAXES.flatMap((t) => t.repartitionLines).flatMap((l) => l.tagNames),
    );
    expect([...distinct].sort()).toEqual([...EE_TAG_NAMES].sort());
    expect(distinct.size).toBe(34);
  });

  test('tax groups are the seven EE VAT groups', () => {
    expect(EE_TAX_GROUPS.map((g) => g.xmlid)).toEqual([
      'tax_group_vat_20',
      'tax_group_vat_22',
      'tax_group_vat_24',
      'tax_group_vat_13',
      'tax_group_vat_9',
      'tax_group_vat_5',
      'tax_group_vat_0',
    ]);
    expect(EE_TAX_GROUPS.every((g) => g.countryCode === 'EE')).toBe(true);
    expect(EE_TAX_GROUPS[0]?.name).toEqual({ en_US: 'VAT 20%', et_EE: 'KM 20%' });
  });

  test('fiscal positions: national is EE, EU ones target account.europe_vat', () => {
    const byXmlid = new Map(EE_FISCAL_POSITIONS.map((f) => [f.xmlid, f]));
    expect(byXmlid.get('afpt_national')?.countryCode).toBe('EE');
    expect(byXmlid.get('afpt_national')?.vatRequired).toBe(true);
    expect(byXmlid.get('afpt_national')?.accountMappings).toEqual([]);
    expect(byXmlid.get('afpt_eu_private')?.countryCode).toBeNull();
    expect(byXmlid.get('afpt_eu_private')?.countryGroupXmlid).toBe('account.europe_vat');
    expect(byXmlid.get('afpt_eu_ic')?.sequence).toBe(2);
    expect(byXmlid.get('afpt_imp_exp')?.sequence).toBe(4);
    expect(byXmlid.get('afpt_imp_exp')?.name).toEqual({
      en_US: 'Import/Export',
      et_EE: 'Import/Eksport',
    });
  });

  test('44 taxes are inactive and 9 carry a KMD INF code, as in the CSV', () => {
    expect(EE_TAXES.filter((t) => !t.active)).toHaveLength(44);
    expect(EE_TAXES.filter((t) => t.active)).toHaveLength(18);
    expect(EE_TAXES.filter((t) => t.kmdInfCode !== null)).toHaveLength(9);
    expect(EE_COUNTS.kmdInfCodedTaxes).toBe(9);
  });

  test('a percent tax keeps its four repartition lines', () => {
    const tax = EE_TAXES.find((t) => t.xmlid === 'l10n_ee_vat_out_24_g');
    expect(tax?.amount).toBe('24.0');
    expect(tax?.taxGroupXmlid).toBe('tax_group_vat_24');
    expect(tax?.fiscalPositionXmlids).toEqual(['afpt_eu_private', 'afpt_national']);
    expect(tax?.repartitionLines.map((l) => [l.repartitionType, l.documentType])).toEqual([
      ['base', 'invoice'],
      ['tax', 'invoice'],
      ['base', 'refund'],
      ['tax', 'refund'],
    ]);
  });

  test('no invented dates: taxes carry no effective dates', () => {
    for (const tax of EE_TAXES) {
      expect(tax).not.toHaveProperty('effectiveFrom');
      expect(tax).not.toHaveProperty('effectiveTo');
    }
  });
});

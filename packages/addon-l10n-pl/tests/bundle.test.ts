import { describe, expect, test } from 'bun:test';

import {
  PL_ACCOUNTS,
  PL_FISCAL_POSITIONS,
  PL_TAGS,
  PL_TAXES,
  PL_TAX_GROUPS,
  PL_TAX_TAG_NAMES,
  plAccountByXmlid,
  plTaxByXmlid,
} from '@odoo/addon-l10n-pl';

const tagXmlids = new Set(PL_TAGS.map((tag) => tag.xmlid));
const taxGroupXmlids = new Set(PL_TAX_GROUPS.map((group) => group.xmlid));
const fiscalPositionXmlids = new Set(PL_FISCAL_POSITIONS.map((position) => position.xmlid));

describe('PL chart/tax bundle (l10n_pl data/template, pinned odoo-old 67611077d3ee)', () => {
  test('pins the source counts', () => {
    expect(PL_ACCOUNTS).toHaveLength(238); // 239 CSV rows, chart01000200 twice
    expect(PL_TAX_GROUPS).toHaveLength(4);
    expect(PL_TAXES).toHaveLength(29);
    expect(PL_TAGS).toHaveLength(9);
    expect(PL_FISCAL_POSITIONS).toHaveLength(4);
    expect(PL_TAXES.reduce((count, tax) => count + tax.repartitionLines.length, 0)).toBe(128);
    expect(PL_TAX_TAG_NAMES).toHaveLength(32);
  });

  test('the repeated account xmlid keeps the later CSV row', () => {
    const repeated = PL_ACCOUNTS.filter((account) => account.xmlid === 'chart01000200');
    expect(repeated).toHaveLength(1);
    expect(repeated[0]).toMatchObject({
      name: {
        en_US: 'Technical equipment and machinery',
        pl_PL: 'Urządzenia techniczne i maszyny',
      },
      code: '01.000.200',
      accountType: 'asset_fixed',
    });
    expect(plAccountByXmlid('chart20000100')?.code).toBe('20.000.100');
    expect(plAccountByXmlid('missing')).toBeUndefined();
  });

  test('every tax group belongs to Poland', () => {
    expect(PL_TAX_GROUPS.map((group) => group.countryRef)).toEqual([
      'base.pl',
      'base.pl',
      'base.pl',
      'base.pl',
    ]);
    expect(PL_TAX_GROUPS.map((group) => group.name.en_US)).toEqual([
      'VAT 23%',
      'VAT 8%',
      'VAT 5%',
      'VAT 0%',
    ]);
  });

  test('every tax reference resolves inside the bundle', () => {
    for (const tax of PL_TAXES) {
      if (tax.taxGroupXmlid) expect(taxGroupXmlids.has(tax.taxGroupXmlid)).toBe(true);
      for (const position of tax.fiscalPositionXmlids) {
        expect(fiscalPositionXmlids.has(position)).toBe(true);
      }
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(plAccountByXmlid(line.accountXmlid)).toBeDefined();
      }
    }
  });

  test('tax rows keep their fields and repartition lines', () => {
    const tax = plTaxByXmlid('vs_kraj_23');
    expect(tax).toMatchObject({
      amount: '23.0',
      amountType: 'percent',
      typeTaxUse: 'sale',
      sequence: '0',
      taxGroupXmlid: 'tax_group_vat_23',
      taxScope: null,
      active: null,
    });
    expect(tax?.repartitionLines).toHaveLength(4);
    expect(tax?.repartitionLines.map((line) => line.repartitionType)).toEqual([
      'base',
      'tax',
      'base',
      'tax',
    ]);
    expect(tax?.repartitionLines.map((line) => line.documentType)).toEqual([
      'invoice',
      'invoice',
      'refund',
      'refund',
    ]);
    expect(tax?.repartitionLines[1]).toMatchObject({
      tagNames: ['K_20'],
      accountXmlid: 'chart22020100',
    });
  });

  test('split repartition factors are kept verbatim', () => {
    const leasing = plTaxByXmlid('vp_leas_purchase');
    expect(leasing?.repartitionLines.map((line) => line.factorPercent)).toEqual([
      null,
      '60',
      '40',
      null,
      '60',
      '40',
    ]);
    expect(leasing?.repartitionLines.map((line) => line.accountXmlid)).toEqual([
      null,
      'chart22010100',
      'chart76010900',
      null,
      'chart22010100',
      'chart76010900',
    ]);
  });

  test('account tags are explicit xmlids and the defined PL tags exist', () => {
    const used = new Set(PL_ACCOUNTS.flatMap((account) => account.tagXmlids));
    expect(used.size).toBeGreaterThan(0);
    for (const token of used) {
      if (token.startsWith('l10n_pl.'))
        expect(tagXmlids.has(token.slice('l10n_pl.'.length))).toBe(true);
    }
    expect(PL_TAGS.find((tag) => tag.name === 'Gold')).toMatchObject({
      xmlid: 'gold_tag',
      applicability: 'taxes',
      countryRef: 'base.pl',
    });
  });

  test('tax tags are names, and Gold maps to the defined tag of that name', () => {
    const gold = PL_TAXES.find((tax) => tax.xmlid === 'vs_kraj_zw_gold');
    expect(gold?.repartitionLines[0]?.tagNames).toEqual(['K_10', 'Gold']);
    expect(PL_TAGS.some((tag) => tag.name === 'Gold')).toBe(true);
  });

  test('fiscal positions keep the CSV order and routing', () => {
    expect(PL_FISCAL_POSITIONS.map((position) => [position.xmlid, position.sequence])).toEqual([
      ['fiscal_position_template_1', '10'],
      ['fiscal_position_template_4', '30'],
      ['fiscal_position_template_2', '20'],
      ['fiscal_position_template_3', '40'],
    ]);
    expect(
      PL_FISCAL_POSITIONS.find((position) => position.xmlid === 'fiscal_position_template_2'),
    ).toMatchObject({
      vatRequired: true,
      countryRef: null,
      countryGroupRef: 'account.europe_vat',
    });
    expect(
      PL_FISCAL_POSITIONS.find((position) => position.xmlid === 'fiscal_position_template_1'),
    ).toMatchObject({
      autoApply: true,
      vatRequired: false,
      countryRef: 'base.pl',
    });
  });
});

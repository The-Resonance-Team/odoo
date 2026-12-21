import { describe, expect, test } from 'bun:test';

import {
  GE_ACCOUNTS,
  GE_COUNTRY_CODE,
  GE_FISCAL_COUNTRY_XMLID,
  GE_FISCAL_POSITIONS,
  GE_TAG_NAMES,
  GE_TAXES,
  GE_TAX_GROUPS,
  geBundleCounts,
} from '@odoo/addon-l10n-ge';

describe('GE bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 306 accounts, 5 groups, 4 positions, 36 taxes, 150 lines, 53 tags', () => {
    expect(geBundleCounts()).toEqual({
      accounts: 306,
      taxGroups: 5,
      fiscalPositions: 4,
      taxes: 36,
      repartitionLines: 150,
      tagNames: 53,
      fiscalPositionLinks: 25,
      originalTaxLinks: 10,
    });
    expect(GE_ACCOUNTS).toHaveLength(306);
    expect(GE_TAX_GROUPS).toHaveLength(5);
    expect(GE_FISCAL_POSITIONS).toHaveLength(4);
    expect(GE_TAXES).toHaveLength(36);
  });

  test('the country is GE and every tax group declares it', () => {
    expect(GE_COUNTRY_CODE).toBe('GE');
    expect(GE_FISCAL_COUNTRY_XMLID).toBe('base.ge');
    expect(GE_TAX_GROUPS.map((group) => group.countryCode)).toEqual(['GE', 'GE', 'GE', 'GE', 'GE']);
    expect(GE_TAX_GROUPS.map((group) => group.xmlid)).toEqual([
      'ge_tax_group_vat_18',
      'ge_tax_group_vat_12',
      'ge_tax_group_vat_5',
      'ge_tax_group_vat_0',
      'ge_tax_group_vat_exempt',
    ]);
    expect(GE_TAX_GROUPS[0]?.name).toEqual({ en_US: 'VAT 18%', ka: 'დღგ 18%' });
  });

  test('the four fiscal positions keep their sequence and country', () => {
    expect(
      GE_FISCAL_POSITIONS.map((fp) => [
        fp.xmlid,
        fp.sequence,
        fp.countryCode,
        fp.autoApply,
        fp.vatRequired,
      ]),
    ).toEqual([
      ['ge_fiscal_position_vat', 10, 'GE', true, true],
      ['ge_fiscal_position_nonvat', 20, 'GE', true, false],
      ['ge_fiscal_position_foreign', 30, null, true, false],
      ['ge_fiscal_position_domestic', 40, 'GE', false, false],
    ]);
  });

  test('tax kinds: 33 percent + 3 import divisions, 18 sale / 16 purchase / 2 none', () => {
    expect(GE_TAXES.filter((tax) => tax.amountType === 'percent')).toHaveLength(33);
    expect(GE_TAXES.filter((tax) => tax.amountType === 'division').map((tax) => tax.xmlid)).toEqual(
      ['ge_import_duty_18', 'ge_import_duty_12', 'ge_import_duty_5'],
    );
    expect(GE_TAXES.filter((tax) => tax.typeTaxUse === 'sale')).toHaveLength(18);
    expect(GE_TAXES.filter((tax) => tax.typeTaxUse === 'purchase')).toHaveLength(16);
    expect(GE_TAXES.filter((tax) => tax.typeTaxUse === 'none').map((tax) => tax.xmlid)).toEqual([
      'ge_vat_sale_18_loss_g',
      'ge_vat_sale_18_retention',
    ]);
    expect(GE_TAXES.every((tax) => tax.taxExigibility === 'on_invoice')).toBe(true);
  });

  test('repartition: 33 taxes have 4 lines and 3 reverse-charge taxes have 6', () => {
    const count = (n: number) =>
      GE_TAXES.filter((tax) => tax.repartitionLines.length === n).map((tax) => tax.xmlid);
    expect(count(4)).toHaveLength(33);
    expect(count(6)).toEqual([
      'ge_rcvat_18_ser',
      'ge_rcvat_18_goods_customs',
      'ge_rcvat_18_goods_fiz',
    ]);
    const reverse = GE_TAXES.find((tax) => tax.xmlid === 'ge_rcvat_18_ser');
    expect(
      reverse?.repartitionLines.map((line) => [
        line.repartitionType,
        line.documentType,
        line.factorPercent,
      ]),
    ).toEqual([
      ['base', 'invoice', '100'],
      ['tax', 'invoice', '100'],
      ['tax', 'invoice', '-100'],
      ['base', 'refund', '100'],
      ['tax', 'refund', '100'],
      ['tax', 'refund', '-100'],
    ]);
    expect(reverse?.repartitionLines[1]?.useInTaxClosing).toBe(true);
  });

  test('tag names are exactly the distinct repartition tags, sorted', () => {
    const distinct = new Set(
      GE_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
    );
    expect([...distinct].sort()).toEqual([...GE_TAG_NAMES]);
    expect(GE_TAG_NAMES).toContain('1(B)');
    expect(GE_TAG_NAMES).toContain('27(T)');
    // 26(B)/26(T) are report-only tags no tax in this addon defines.
    expect(GE_TAG_NAMES).not.toContain('26(B)');
  });

  test('original-tax links are the ten documented reversals', () => {
    const links = GE_TAXES.filter((tax) => tax.originalTaxXmlids.length > 0).map(
      (tax) => `${tax.xmlid} -> ${tax.originalTaxXmlids.join(',')}`,
    );
    expect(links).toEqual([
      'ge_vat_sale_18_sp_sale -> ge_vat_sale_18',
      'ge_vat_sale_18_adv -> ge_vat_sale_18',
      'ge_vat_sale_18_other -> ge_vat_sale_18',
      'ge_vat_sale_0_ex -> ge_vat_sale_18',
      'ge_vat_sale_exempt_financial -> ge_vat_sale_18',
      'ge_vat_sale_exempt_land -> ge_vat_sale_18',
      'ge_vat_sale_exempt_other -> ge_vat_sale_18',
      'ge_rcvat_18_ser -> ge_vat_purchase_18',
      'ge_rcvat_18_goods_customs -> ge_vat_purchase_18',
      'ge_rcvat_18_goods_fiz -> ge_vat_purchase_18',
    ]);
  });

  test('every tax reference resolves inside the bundle', () => {
    const accountXmlids = new Set(GE_ACCOUNTS.map((account) => account.xmlid));
    const groupXmlids = new Set(GE_TAX_GROUPS.map((group) => group.xmlid));
    const positionXmlids = new Set(GE_FISCAL_POSITIONS.map((fp) => fp.xmlid));
    const taxXmlids = new Set(GE_TAXES.map((tax) => tax.xmlid));
    for (const tax of GE_TAXES) {
      if (tax.taxGroupXmlid !== null) expect(groupXmlids.has(tax.taxGroupXmlid)).toBe(true);
      for (const fp of tax.fiscalPositionXmlids) expect(positionXmlids.has(fp)).toBe(true);
      for (const original of tax.originalTaxXmlids) expect(taxXmlids.has(original)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid !== null) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('amounts keep the exact CSV text', () => {
    const amounts = new Map<string, number>();
    for (const tax of GE_TAXES) {
      const key = tax.amount ?? 'null';
      amounts.set(key, (amounts.get(key) ?? 0) + 1);
    }
    expect(Object.fromEntries([...amounts].sort())).toEqual({ '0': 13, '100': 3, '18': 20 });
  });

  test('accounts: unique codes, complete parents, applied Boolean defaults', () => {
    expect(new Set(GE_ACCOUNTS.map((account) => account.code)).size).toBe(306);
    const xmlids = new Set(GE_ACCOUNTS.map((account) => account.xmlid));
    for (const account of GE_ACCOUNTS) {
      if (account.parentXmlid !== null) expect(xmlids.has(account.parentXmlid)).toBe(true);
    }
    expect(GE_ACCOUNTS.filter((account) => !account.active)).toHaveLength(50);
    expect(GE_ACCOUNTS.filter((account) => account.reconcile)).toHaveLength(36);
    expect(GE_ACCOUNTS.find((account) => account.xmlid === 'ge_account_100000')).toMatchObject({
      code: '100000',
      accountType: 'asset_current',
      active: false,
      parentXmlid: null,
    });
    expect(GE_ACCOUNTS.find((account) => account.xmlid === 'ge_account_120110')?.name).toEqual({
      en_US: 'Cash in Bank Local Currency',
      ka: 'ფული ბანკში (ეროვნული ვალუტა)',
    });
  });
});

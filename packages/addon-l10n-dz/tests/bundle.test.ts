import { describe, expect, test } from 'bun:test';

import {
  DZ_ACCOUNTS,
  DZ_COUNTS,
  DZ_FISCAL_POSITIONS,
  DZ_TAG_NAMES,
  DZ_TAXES,
  DZ_TAX_GROUPS,
  dzAccountCode,
} from '@odoo/addon-l10n-dz';

describe('DZ bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 294 accounts, 3 groups, 4 positions, 42 taxes, 168 lines, 56 tags', () => {
    expect(DZ_ACCOUNTS).toHaveLength(294);
    expect(DZ_TAX_GROUPS).toHaveLength(3);
    expect(DZ_FISCAL_POSITIONS).toHaveLength(4);
    expect(DZ_TAXES).toHaveLength(42);
    expect(DZ_TAXES.every((tax) => tax.amountType === 'percent')).toBe(true);
    expect(DZ_TAXES.flatMap((tax) => tax.repartitionLines)).toHaveLength(168);
    expect(DZ_TAG_NAMES).toHaveLength(56);
    expect(DZ_COUNTS).toEqual({
      accountRows: 294,
      taxGroups: 3,
      fiscalPositions: 4,
      taxes: 42,
      percentTaxes: 42,
      groupTaxes: 0,
      repartitionLines: 168,
      tagNames: 56,
      fiscalPositionLinks: 101,
      alternativeLinks: 21,
    });
  });

  test('the first account keeps its source values', () => {
    expect(DZ_ACCOUNTS[0]).toEqual({
      xmlid: 'l10n_dz_101',
      name: {
        en_US: 'Issued capital or share capital or endowment fund, or operating fund',
        fr_FR: 'Capital émis ou capital social ou fonds de dotation, ou fonds d’exploitation',
      },
      code: '101',
      accountType: 'equity',
      tagXmlids: [],
      reconcile: false,
    });
  });

  test('codes are unique before and after the 6-digit padding', () => {
    const codes = DZ_ACCOUNTS.map((account) => account.code);
    expect(new Set(codes).size).toBe(codes.length);
    const padded = codes.map((code) => dzAccountCode(code));
    expect(new Set(padded).size).toBe(padded.length);
    expect(DZ_ACCOUNTS.every((account) => account.reconcile !== null)).toBe(true);
    expect(DZ_ACCOUNTS.filter((account) => account.reconcile).length).toBe(26);
  });

  test('receivable/payable rows and operating tags are kept', () => {
    const payable = DZ_ACCOUNTS.find((account) => account.xmlid === 'l10n_dz_401');
    expect(payable).toMatchObject({
      code: '401',
      accountType: 'liability_payable',
      reconcile: true,
    });
    const purchases = DZ_ACCOUNTS.find((account) => account.xmlid === 'l10n_dz_600');
    expect(purchases?.tagXmlids).toEqual(['account.account_tag_operating']);
    const tagged = DZ_ACCOUNTS.flatMap((account) => account.tagXmlids);
    expect(tagged).toHaveLength(88);
    expect(tagged.filter((tag) => tag === 'account.account_tag_operating')).toHaveLength(71);
  });

  test('the tax groups declare the DZ country', () => {
    expect(
      DZ_TAX_GROUPS.map((group) => [group.xmlid, group.name.en_US, group.countryCode]),
    ).toEqual([
      ['l10n_dz_tax_group_vat_0', 'VAT 0%', 'DZ'],
      ['l10n_dz_tax_group_vat_9', 'VAT 9%', 'DZ'],
      ['l10n_dz_tax_group_vat_19', 'VAT 19%', 'DZ'],
    ]);
  });

  test('fiscal positions keep sequence, country and country group', () => {
    expect(
      DZ_FISCAL_POSITIONS.map((position) => [
        position.xmlid,
        position.sequence,
        position.countryCode,
        position.countryGroupXmlid,
      ]),
    ).toEqual([
      ['fiscal_position_template_national', 10, 'DZ', null],
      ['fiscal_position_template_exo', 30, null, null],
      ['fiscal_position_template_export_import', 40, null, null],
      ['fiscal_position_template_eu_free_trade', 20, null, 'account.europe_vat'],
    ]);
    expect(
      DZ_FISCAL_POSITIONS.find((p) => p.xmlid === 'fiscal_position_template_export_import')?.name
        .fr_FR,
    ).toBeUndefined();
  });

  test('every tax reference resolves inside the bundle', () => {
    const groups = new Set(DZ_TAX_GROUPS.map((group) => group.xmlid));
    const positions = new Set(DZ_FISCAL_POSITIONS.map((position) => position.xmlid));
    const taxes = new Set(DZ_TAXES.map((tax) => tax.xmlid));
    for (const tax of DZ_TAXES) {
      if (tax.taxGroupXmlid) expect(groups.has(tax.taxGroupXmlid)).toBe(true);
      for (const position of tax.fiscalPositionXmlids) expect(positions.has(position)).toBe(true);
      for (const original of tax.originalTaxXmlids) expect(taxes.has(original)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) {
          expect(DZ_ACCOUNTS.some((account) => account.xmlid === line.accountXmlid)).toBe(true);
        }
      }
    }
    expect(DZ_TAXES.filter((tax) => tax.taxGroupXmlid === null)).toHaveLength(0);
    expect(DZ_TAXES.filter((tax) => !tax.active)).toHaveLength(26);
  });

  test('repartition lines are the 84/84 invoice/refund base/tax pairs', () => {
    const lines = DZ_TAXES.flatMap((tax) => tax.repartitionLines);
    expect(lines.filter((line) => line.repartitionType === 'base')).toHaveLength(84);
    expect(lines.filter((line) => line.repartitionType === 'tax')).toHaveLength(84);
    expect(lines.filter((line) => line.documentType === 'invoice')).toHaveLength(84);
    expect(lines.filter((line) => line.documentType === 'refund')).toHaveLength(84);
    expect(lines.every((line) => line.factorPercent === '100')).toBe(true);
    const distinct = new Set(lines.flatMap((line) => line.tagNames));
    expect([...distinct].sort()).toEqual([...DZ_TAG_NAMES].sort());
  });

  test('tax amounts and alternative links stay per row', () => {
    const amounts = DZ_TAXES.reduce<Record<string, number>>((acc, tax) => {
      const key = tax.amount ?? 'null';
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {});
    expect(amounts).toEqual({ '0.0': 20, '19.0': 14, '9.0': 8 });
    const first = DZ_TAXES[0];
    expect(first).toMatchObject({
      xmlid: 'l10n_dz_vat_sale_19_prod',
      sequence: 1,
      amount: '19.0',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'l10n_dz_tax_group_vat_19',
      originalTaxXmlids: [],
    });
    expect(first?.repartitionLines).toHaveLength(4);
    expect(
      DZ_TAXES.find((tax) => tax.xmlid === 'l10n_dz_vat_purchase_0')?.originalTaxXmlids,
    ).toEqual(['l10n_dz_vat_purchase_9', 'l10n_dz_vat_purchase_19']);
  });
});

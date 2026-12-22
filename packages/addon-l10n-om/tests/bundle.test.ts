import { describe, expect, test } from 'bun:test';

import {
  OM_ACCOUNTS,
  OM_COUNTS,
  OM_FISCAL_POSITIONS,
  OM_PROVENANCE,
  OM_TAX_GROUPS,
  OM_TAXES,
  type OmTaxBundleRow,
} from '@odoo/addon-l10n-om';

const tax = (xmlid: string): OmTaxBundleRow => {
  const found = OM_TAXES.find((row) => row.xmlid === xmlid);
  if (!found) throw new Error(`missing tax ${xmlid}`);
  return found;
};

describe('Oman chart/tax bundle (pinned odoo-old 67611077d3ee)', () => {
  test('pins the CSV counts', () => {
    expect(OM_COUNTS).toEqual({
      accountRows: 172,
      accountGroups: 29,
      taxGroups: 4,
      fiscalPositions: 2,
      taxes: 13,
      percentTaxes: 12,
      divisionTaxes: 1,
      repartitionLines: 56,
      tagEntries: 48,
      fiscalPositionLinks: 12,
    });
    expect(OM_ACCOUNTS).toHaveLength(OM_COUNTS.accountRows);
    expect(OM_TAX_GROUPS).toHaveLength(OM_COUNTS.taxGroups);
    expect(OM_FISCAL_POSITIONS).toHaveLength(OM_COUNTS.fiscalPositions);
    expect(OM_TAXES).toHaveLength(OM_COUNTS.taxes);
    expect(OM_TAXES.reduce((n, row) => n + row.repartitionLines.length, 0)).toBe(
      OM_COUNTS.repartitionLines,
    );
  });

  test('provenance names the pinned module and sources', () => {
    expect(OM_PROVENANCE).toEqual({
      module: 'l10n_om',
      template: 'om',
      odooCommit: '67611077d3ee',
      sources: [
        'data/template/account.account-om.csv',
        'data/template/account.tax.group-om.csv',
        'data/template/account.tax-om.csv',
        'data/template/account.fiscal.position-om.csv',
      ],
    });
  });

  test('accounts keep the CSV tree, types and translated names', () => {
    const byXmlid = new Map(OM_ACCOUNTS.map((row) => [row.xmlid, row]));
    expect(OM_ACCOUNTS.filter((row) => row.active === false)).toHaveLength(29);
    for (const row of OM_ACCOUNTS) {
      expect(row.code).not.toBeNull();
      if (row.parentXmlid !== null) expect(byXmlid.has(row.parentXmlid)).toBe(true);
    }
    expect(byXmlid.get('om_group_16')).toEqual({
      xmlid: 'om_group_16',
      name: { en_US: 'VAT', ar: 'ضريبة القيمة المضافة' },
      code: '2009',
      accountType: 'asset_current',
      reconcile: null,
      nonTrade: null,
      active: false,
      parentXmlid: null,
    });
    expect(byXmlid.get('om_account_200902')).toEqual({
      xmlid: 'om_account_200902',
      name: { en_US: 'VAT Output', ar: 'مخرجات ضريبة القيمة المضافة' },
      code: '200902',
      accountType: 'liability_current',
      reconcile: false,
      nonTrade: null,
      active: true,
      parentXmlid: 'om_group_16',
    });
  });

  test('tax groups are the four Omani VAT groups', () => {
    expect(OM_TAX_GROUPS.map((row) => row.xmlid)).toEqual([
      'tax_group_vat_5',
      'tax_group_vat_0',
      'tax_group_vat_exempt',
      'tax_group_vat_rc_5',
    ]);
    for (const row of OM_TAX_GROUPS) expect(row.countryCode).toBe('OM');
    expect(OM_TAX_GROUPS[0]?.name).toEqual({
      en_US: 'VAT 5%',
      ar: 'ضريبة القيمة المضافة 5%',
    });
  });

  test('fiscal positions are Oman (country) and Non-Oman (no country)', () => {
    expect(OM_FISCAL_POSITIONS).toEqual([
      {
        xmlid: 'fiscal_position_template_dom',
        sequence: 1,
        name: { en_US: 'Oman', ar: 'عمان' },
        autoApply: true,
        vatRequired: false,
        active: true,
        countryCode: 'OM',
        countryGroupXmlid: null,
      },
      {
        xmlid: 'fiscal_position_non_oman',
        sequence: 2,
        name: { en_US: 'Non-Oman', ar: 'غير عمان' },
        autoApply: true,
        vatRequired: false,
        active: true,
        countryCode: null,
        countryGroupXmlid: null,
      },
    ]);
  });

  test('every tax reference resolves inside the bundle', () => {
    const groups = new Set(OM_TAX_GROUPS.map((row) => row.xmlid));
    const positions = new Set(OM_FISCAL_POSITIONS.map((row) => row.xmlid));
    const accounts = new Set(OM_ACCOUNTS.map((row) => row.xmlid));
    expect(new Set(OM_TAXES.map((row) => row.xmlid)).size).toBe(OM_TAXES.length);
    for (const row of OM_TAXES) {
      if (row.taxGroupXmlid) expect(groups.has(row.taxGroupXmlid)).toBe(true);
      for (const fp of row.fiscalPositionXmlids) expect(positions.has(fp)).toBe(true);
      for (const line of row.repartitionLines) {
        if (line.accountXmlid) expect(accounts.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('the 5% sale tax keeps its fields and four repartition lines', () => {
    expect(tax('l10n_om_sale_vat_5')).toMatchObject({
      sequence: 1,
      name: { en_US: '5%' },
      description: { ar: 'ضريبة القيمة المضافة 5%' },
      invoiceLabel: { en_US: '5%' },
      priceInclude: false,
      amount: '5',
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_vat_5',
      fiscalPositionXmlids: ['fiscal_position_template_dom'],
      includeBaseAmount: false,
      priceIncludeOverride: null,
      isBaseAffected: null,
    });
    expect(tax('l10n_om_sale_vat_5').repartitionLines).toEqual([
      {
        repartitionType: 'base',
        documentType: 'invoice',
        factorPercent: '100',
        tagNames: ['1a_B'],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        factorPercent: '100',
        tagNames: ['1a_T'],
        accountXmlid: 'om_account_200902',
      },
      {
        repartitionType: 'base',
        documentType: 'refund',
        factorPercent: '100',
        tagNames: ['1a_B'],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        factorPercent: '100',
        tagNames: ['1a_T'],
        accountXmlid: 'om_account_200902',
      },
    ]);
  });

  test('the division-import tax keeps Odoo base amount overrides', () => {
    expect(tax('l10n_om_purchase_5_ex_vat')).toMatchObject({
      sequence: 9,
      amount: '100',
      amountType: 'division',
      includeBaseAmount: true,
      priceIncludeOverride: 'tax_included',
      isBaseAffected: true,
      fiscalPositionXmlids: [],
    });
    expect(tax('l10n_om_purchase_5_ex')).toMatchObject({
      amount: '0',
      amountType: 'percent',
      isBaseAffected: true,
    });
  });

  test('the reverse-charge tax credits and debits with a negative line', () => {
    const rcm = tax('l10n_om_purchase_5_RCM');
    expect(rcm.repartitionLines.map((line) => line.factorPercent)).toEqual([
      '100',
      '100',
      '-100',
      '100',
      '100',
      '-100',
    ]);
    expect(rcm.repartitionLines.map((line) => line.tagNames)).toEqual([
      ['2b_B', '6a_B'],
      ['6a_T'],
      ['2b_T'],
      ['2b_B', '6a_B'],
      ['6a_T'],
      ['2b_T'],
    ]);
  });
});

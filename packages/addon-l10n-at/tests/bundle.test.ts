import { describe, expect, test } from 'bun:test';

import {
  AT_ACCOUNTS,
  AT_COUNTS,
  AT_FISCAL_POSITIONS,
  AT_PROVENANCE,
  AT_TAGS,
  AT_TAXES,
  AT_TAX_GROUPS,
  AT_TAX_REPORT,
} from '@odoo/addon-l10n-at';

describe('Austrian chart/tax bundle (l10n_at data files)', () => {
  test('pins the generated counts', () => {
    expect(AT_COUNTS).toEqual({
      accounts: 238,
      taxGroups: 7,
      fiscalPositions: 4,
      fiscalPositionAccountMappings: 9,
      taxes: 61,
      repartitionLines: 258,
      taxesWithoutTemplateLines: 2,
      taxTagRefs: 254,
      fiscalPositionTaxLinks: 103,
      originalTaxLinks: 12,
      xmlTags: 81,
      csvTags: 950,
      tags: 1031,
      externalAccountTagRefs: 2,
    });
  });

  test('names the pinned source commit', () => {
    expect(AT_PROVENANCE).toMatchObject({
      module: 'l10n_at',
      template: 'at',
      odooCommit: '67611077d3ee',
    });
  });

  test('account rows are unique and every row has a 4-digit code', () => {
    expect(AT_ACCOUNTS).toHaveLength(238);
    expect(new Set(AT_ACCOUNTS.map((row) => row.xmlid)).size).toBe(238);
    for (const row of AT_ACCOUNTS) expect(row.code).toMatch(/^\d{4}$/);
  });

  test('a chart row keeps its Odoo values', () => {
    // account.account-at.csv:1-2 header plus the 1600 row; code_digits '4'.
    expect(AT_ACCOUNTS.find((row) => row.xmlid === 'chart_at_template_1600')).toEqual({
      xmlid: 'chart_at_template_1600',
      name: { en_US: 'Merchandise', de: 'Handelswaren' },
      code: '1600',
      reconcile: false,
      nonTrade: null,
      accountType: 'asset_current',
      tagXmlids: ['l10n_at.account_tag_l10n_at_ABI3', 'l10n_at.account_tag_external_code_1600'],
    });
  });

  test('account tag references resolve, except the two account module tags', () => {
    const known = new Set(AT_TAGS.map((tag) => tag.xmlid));
    const external = new Set<string>();
    for (const account of AT_ACCOUNTS) {
      for (const ref of account.tagXmlids) {
        const [module, ...rest] = ref.split('.');
        if (module === 'l10n_at') expect(known.has(rest.join('.'))).toBe(true);
        else external.add(ref);
      }
    }
    expect([...external].sort()).toEqual([
      'account.account_tag_financing',
      'account.account_tag_operating',
    ]);
  });

  test('tax groups are the seven Austrian rates', () => {
    expect(AT_TAX_GROUPS).toEqual([
      { xmlid: 'tax_group_0', name: { en_US: '0%' }, countryCode: 'AT' },
      { xmlid: 'tax_group_49', name: { en_US: '4.9%' }, countryCode: 'AT' },
      { xmlid: 'tax_group_10', name: { en_US: '10%' }, countryCode: 'AT' },
      { xmlid: 'tax_group_12', name: { en_US: '12%' }, countryCode: 'AT' },
      { xmlid: 'tax_group_13', name: { en_US: '13%' }, countryCode: 'AT' },
      { xmlid: 'tax_group_19', name: { en_US: '19%' }, countryCode: 'AT' },
      { xmlid: 'tax_group_20', name: { en_US: '20%' }, countryCode: 'AT' },
    ]);
  });

  test('fiscal positions keep their sequences and account mappings', () => {
    expect(
      AT_FISCAL_POSITIONS.map((fp) => ({
        xmlid: fp.xmlid,
        sequence: fp.sequence,
        countryCode: fp.countryCode,
        countryGroupXmlid: fp.countryGroupXmlid,
        vatRequired: fp.vatRequired,
        mappings: fp.accountMappings.length,
      })),
    ).toEqual([
      {
        xmlid: 'fiscal_position_template_national_w_uid',
        sequence: 10,
        countryCode: 'AT',
        countryGroupXmlid: null,
        vatRequired: false,
        mappings: 0,
      },
      {
        xmlid: 'fiscal_position_template_national',
        sequence: 30,
        countryCode: null,
        countryGroupXmlid: 'account.europe_vat',
        vatRequired: false,
        mappings: 0,
      },
      {
        xmlid: 'fiscal_position_template_eu',
        sequence: 20,
        countryCode: null,
        countryGroupXmlid: 'account.europe_vat',
        vatRequired: true,
        mappings: 5,
      },
      {
        xmlid: 'fiscal_position_template_non_eu',
        sequence: 40,
        countryCode: null,
        countryGroupXmlid: null,
        vatRequired: false,
        mappings: 4,
      },
    ]);
  });

  test('tax rows are unique and every reference resolves', () => {
    expect(AT_TAXES).toHaveLength(61);
    expect(new Set(AT_TAXES.map((row) => row.xmlid)).size).toBe(61);
    const groups = new Set(AT_TAX_GROUPS.map((row) => row.xmlid));
    const positions = new Set(AT_FISCAL_POSITIONS.map((row) => row.xmlid));
    const taxes = new Set(AT_TAXES.map((row) => row.xmlid));
    const accounts = new Set(AT_ACCOUNTS.map((row) => row.xmlid));
    for (const tax of AT_TAXES) {
      if (tax.taxGroupXmlid) expect(groups.has(tax.taxGroupXmlid)).toBe(true);
      for (const fp of tax.fiscalPositionXmlids) expect(positions.has(fp)).toBe(true);
      for (const other of tax.originalTaxXmlids) expect(taxes.has(other)).toBe(true);
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(accounts.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('a tax keeps its Odoo values and repartition lines', () => {
    const tax = AT_TAXES.find(
      (row) => row.xmlid === 'account_tax_template_sales_rev_charge_0_code021',
    );
    expect(tax).toMatchObject({
      xmlid: 'account_tax_template_sales_rev_charge_0_code021',
      name: { en_US: '0% Ust L' },
      description: {
        en_US: 'UST_021 Section 19 (1) second sentence (Tax liability concerns service recipient)',
        de: 'UST_021 § 19 Abs. 1 zweiter Satz (Steuerschuld betrifft Leistungsempfänger)',
      },
      invoiceLabel: { en_US: '0%' },
      sequence: 400,
      typeTaxUse: 'sale',
      taxScope: null,
      amount: '0.0',
      amountType: 'percent',
      active: null,
      taxGroupXmlid: 'tax_group_0',
      fiscalPositionXmlids: [
        'fiscal_position_template_national_w_uid',
        'fiscal_position_template_national',
      ],
      originalTaxXmlids: [],
      invoiceLegalNotes: null,
      defaultRepartitionLines: false,
    });
    expect(tax?.repartitionLines).toEqual([
      {
        repartitionType: 'base',
        documentType: 'invoice',
        tagNames: ['KZ 000', 'KZ 021'],
        accountXmlid: null,
        factorPercent: '100',
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        tagNames: ['KZ 021'],
        accountXmlid: 'chart_at_template_3505',
        factorPercent: '100',
      },
      {
        repartitionType: 'base',
        documentType: 'refund',
        tagNames: ['KZ 000', 'KZ 021'],
        accountXmlid: null,
        factorPercent: '100',
      },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        tagNames: ['KZ 021'],
        accountXmlid: 'chart_at_template_3505',
        factorPercent: '100',
      },
    ]);
  });

  test('two taxes ship without repartition lines (Odoo adds four defaults)', () => {
    expect(AT_TAXES.filter((tax) => tax.defaultRepartitionLines).map((tax) => tax.xmlid)).toEqual([
      'account_tax_template_purchase_xx_code061',
      'account_tax_template_purchase_xx_code083',
    ]);
  });

  test('tag rows merge the XML and CSV sources without duplicate xmlids', () => {
    expect(AT_TAGS).toHaveLength(1031);
    expect(new Set(AT_TAGS.map((tag) => tag.xmlid)).size).toBe(1031);
    expect(AT_TAGS.filter((tag) => tag.color === 1)).toHaveLength(81);
    expect(AT_TAGS.filter((tag) => tag.countryCode === null).map((tag) => tag.xmlid)).toEqual([
      'account_tag_l10n_at_PCVIII3',
      'account_tag_l10n_at_PCVIII4',
      'account_tag_l10n_at_RCR',
      'account_tag_l10n_at_RRR',
      'account_tag_l10n_at_ARR',
    ]);
  });

  test('every tax repartition tag is declared or created by the report', () => {
    const declared = new Set(AT_TAGS.map((tag) => tag.name));
    const created = new Set(
      AT_TAX_REPORT.lines.flatMap((line) =>
        line.expressions.flatMap((expression) => expression.references.tags),
      ),
    );
    const used = new Set(
      AT_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
    );
    expect(used.size).toBe(55);
    for (const name of used) expect(declared.has(name) || created.has(name)).toBe(true);
  });
});

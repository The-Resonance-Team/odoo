import { describe, expect, test } from 'bun:test';

import {
  NL_ACCOUNTS,
  NL_ACCOUNT_TAGS,
  NL_COUNTRY_GROUP,
  NL_COUNTS,
  NL_FISCAL_POSITIONS,
  NL_PROVENANCE,
  NL_TAXES,
  NL_TAX_GROUPS,
} from '@odoo/addon-l10n-nl';

describe('NL chart bundle (odoo-old l10n_nl @67611077d3ee)', () => {
  test('pins the generated counts and provenance', () => {
    expect(NL_COUNTS).toEqual({
      accountRows: 350,
      accountTags: 48,
      taxGroups: 3,
      fiscalPositions: 6,
      taxes: 31,
      repartitionLines: 144,
      taxTagNames: 19,
      fiscalPositionTaxLinks: 46,
      fiscalPositionAccountMappings: 15,
    });
    expect(NL_PROVENANCE.module).toBe('l10n_nl');
    expect(NL_PROVENANCE.template).toBe('nl');
    expect(NL_PROVENANCE.odooCommit).toBe('67611077d3ee');
    expect(NL_ACCOUNTS).toHaveLength(NL_COUNTS.accountRows);
    expect(NL_TAXES).toHaveLength(NL_COUNTS.taxes);
  });

  test('every account tag reference resolves to an XML tag record', () => {
    const known = new Set(NL_ACCOUNT_TAGS.map((tag) => tag.xmlid));
    for (const account of NL_ACCOUNTS) {
      for (const tag of account.tagXmlids) expect(known.has(tag)).toBe(true);
    }
  });

  test('keeps the unquoted CSV enum and the translated account names', () => {
    const account = NL_ACCOUNTS.find((row) => row.key === '1205');
    expect(account).toEqual({
      key: '1205',
      name: {
        en_US: 'Prepaid expenses',
        nl: 'Vooruitbetaalde kosten',
        de: 'Aktive Rechnungsabgrenzungsposten',
      },
      code: '1205',
      accountType: 'asset_current',
      tagXmlids: ['l10n_nl.account_tag_27'],
      reconcile: false,
      nonTrade: null,
    });
    expect(NL_ACCOUNTS.find((row) => row.key === 'recv_pos')?.code).toBe('1101');
  });

  test('parses a tax with its group, positions and four repartition lines', () => {
    const tax = NL_TAXES.find((row) => row.key === 'btw_21');
    expect(tax).toBeDefined();
    expect(tax?.sequence).toBe(5);
    expect(tax?.amount).toBe('21.0');
    expect(tax?.amountType).toBe('percent');
    expect(tax?.typeTaxUse).toBe('sale');
    expect(tax?.taxGroupKey).toBe('tax_group_21');
    expect(tax?.fiscalPositionKeys).toEqual([
      'fiscal_position_template_eu_private',
      'l10n_nl_domestic_fiscal_position',
    ]);
    expect(tax?.ublCiiTaxCategoryCode).toBe('S');
    expect(tax?.repartitionLines.map((line) => [line.repartitionType, line.documentType])).toEqual([
      ['base', 'invoice'],
      ['tax', 'invoice'],
      ['base', 'refund'],
      ['tax', 'refund'],
    ]);
    expect(tax?.repartitionLines[1]?.tagNames).toEqual(['1a (BTW)']);
    expect(tax?.repartitionLines[1]?.accountKey).toBe('vat_payable_h');
    expect(tax?.repartitionLines[1]?.useInTaxClosing).toBe(true);
    expect(tax?.repartitionLines[0]?.useInTaxClosing).toBe(false);
  });

  test('keeps negative repartition factors and original taxes', () => {
    const tax = NL_TAXES.find((row) => row.key === 'btw_ink_0');
    expect(tax?.originalTaxKeys).toEqual(['btw_21_buy']);
    expect(tax?.fiscalPositionKeys).toEqual(['fiscal_position_template_transferred']);
    const negative = tax?.repartitionLines.filter((line) => line.factorPercent === '-100') ?? [];
    expect(negative).toHaveLength(2);
    expect(negative.every((line) => line.accountKey === 'vat_refund_h_d')).toBe(true);
  });

  test('reads the three tax groups with the NL country', () => {
    expect(NL_TAX_GROUPS).toEqual([
      {
        key: 'tax_group_0',
        name: { en_US: 'VAT 0%', nl: 'BTW 0%', de: 'MwSt. 0%' },
        countryCode: 'NL',
      },
      {
        key: 'tax_group_9',
        name: { en_US: 'VAT 9%', nl: 'BTW 9%', de: 'MwSt. 9%' },
        countryCode: 'NL',
      },
      {
        key: 'tax_group_21',
        name: { en_US: 'VAT 21%', nl: 'BTW 21%', de: 'MwSt. 21%' },
        countryCode: 'NL',
      },
    ]);
  });

  test('reads account-tag records including active flags and entities', () => {
    const cash = NL_ACCOUNT_TAGS.find((tag) => tag.xmlid === 'l10n_nl.account_tag_25');
    expect(cash).toEqual({
      xmlid: 'l10n_nl.account_tag_25',
      name: {
        en_US: 'Cash at bank and in hand',
        nl: 'Liquide middelen',
        de: 'Kassenbestand und Bankguthaben',
      },
      applicability: 'accounts',
      countryCode: 'NL',
      active: true,
    });
    expect(NL_ACCOUNT_TAGS.find((tag) => tag.xmlid === 'l10n_nl.account_tag_32')?.active).toBe(
      false,
    );
    expect(NL_ACCOUNT_TAGS.find((tag) => tag.xmlid === 'l10n_nl.account_tag_32')?.name.en_US).toBe(
      'Taxes & social charges',
    );
    expect(NL_ACCOUNT_TAGS.filter((tag) => !tag.active)).toHaveLength(11);
  });

  test('reads fiscal positions with their account mappings', () => {
    expect(NL_FISCAL_POSITIONS.map((position) => position.key)).toEqual([
      'l10n_nl_domestic_fiscal_position',
      'fiscal_position_template_transferred',
      'fiscal_position_template_eu_private',
      'fiscal_position_template_eu',
      'fiscal_position_template_non_eu',
      'fiscal_position_template_eu_no_taxes_report',
    ]);
    const domestic = NL_FISCAL_POSITIONS[0];
    expect(domestic?.sequence).toBe(10);
    expect(domestic?.autoApply).toBe(true);
    expect(domestic?.countryGroupXmlid).toBe('l10n_nl.mainland_nl');
    const eu = NL_FISCAL_POSITIONS.find((row) => row.key === 'fiscal_position_template_eu');
    expect(eu?.vatRequired).toBe(true);
    expect(eu?.accountMappings).toHaveLength(6);
    expect(eu?.accountMappings[0]).toEqual({ srcKey: '7001', destKey: '7002' });
  });

  test('reads the mainland NL country group', () => {
    expect(NL_COUNTRY_GROUP).toEqual({
      key: 'mainland_nl',
      name: 'Netherlands VAT',
      code: 'NL-VAT',
      countryXmlids: ['base.nl'],
      excludeStateXmlids: ['base.state_nl_bq1', 'base.state_nl_bq2', 'base.state_nl_bq3'],
    });
  });
});

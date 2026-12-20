import { describe, expect, test } from 'bun:test';

import {
  DK_ACCOUNTS,
  DK_ACCOUNT_TAGS,
  DK_COUNTS,
  DK_FISCAL_POSITIONS,
  DK_TAXES,
  DK_TAX_GROUPS,
  DK_TAX_TAG_NAMES,
  dkChartTemplateDefaults,
  utilityBankAccountTag,
} from '../index';

describe('DK chart/tax bundle', () => {
  test('counts are pinned to the audited source files', () => {
    expect(DK_COUNTS).toEqual({
      accountRows: 488,
      accountTags: 489,
      taxGroups: 1,
      fiscalPositions: 4,
      fiscalPositionAccountLinks: 4,
      taxes: 69,
      percentTaxes: 69,
      groupTaxes: 0,
      repartitionLines: 350,
      tagNames: 11,
      fiscalPositionLinks: 106,
      originalTaxLinks: 8,
      childTaxLinks: 0,
    });
  });

  test('the 1010 account keeps its code, type, tag and Danish name', () => {
    const account = DK_ACCOUNTS.find((row) => row.xmlid === 'dk_coa_1010');
    expect(account).toEqual({
      xmlid: 'dk_coa_1010',
      name: { en_US: 'Sale of goods and services', da_DK: 'Salg af varer og ydelser' },
      code: '1010',
      accountType: 'income',
      tagXmlids: ['l10n_dk.account_tag_1010'],
      reconcile: false,
      nonTrade: null,
      active: true,
    });
  });

  test('account codes are the raw numeric CSV codes and tags are DK account tags', () => {
    // The CSV codes are unpadded (1010, 36901, ...); code_digits '6' is applied
    // by the chart-template loader, which is out of scope here.
    expect(DK_ACCOUNTS.every((row) => /^\d+$/.test(row.code))).toBe(true);
    expect(DK_ACCOUNTS.find((row) => row.xmlid === 'dk_coa_1010')?.code).toBe('1010');
    expect(DK_ACCOUNT_TAGS.every((tag) => tag.applicability === 'accounts')).toBe(true);
    expect(DK_ACCOUNT_TAGS.every((tag) => tag.countryCode === 'DK')).toBe(true);
    expect(DK_ACCOUNT_TAGS.find((tag) => tag.xmlid === 'account_tag_6480')?.name).toBe('6480');
  });

  test('the single tax group is the Danish default', () => {
    expect(DK_TAX_GROUPS).toEqual([
      { xmlid: 'default_tax_group', name: { en_US: 'Taxes' }, countryCode: 'DK' },
    ]);
  });

  test('the four fiscal positions keep their sequence and account mappings', () => {
    expect(DK_FISCAL_POSITIONS.map((fp) => [fp.xmlid, fp.sequence, fp.autoApply])).toEqual([
      ['fiscal_position_template_dk_vat', 10, true],
      ['fiscal_position_template_eu', 30, true],
      ['fiscal_position_template_eu_taxid', 20, true],
      ['fiscal_position_template_3lande', 40, true],
    ]);
    const eu = DK_FISCAL_POSITIONS.find((fp) => fp.xmlid === 'fiscal_position_template_eu_taxid');
    expect(eu?.countryGroupXmlid).toBe('account.europe_vat');
    expect(eu?.vatRequired).toBe(true);
    expect(eu?.accountMappings).toEqual([
      { srcXmlid: 'dk_coa_1010', destXmlid: 'dk_coa_1050' },
      { srcXmlid: 'dk_coa_1610', destXmlid: 'dk_coa_1630' },
    ]);
    const third = DK_FISCAL_POSITIONS.find((fp) => fp.xmlid === 'fiscal_position_template_3lande');
    expect(third?.accountMappings).toEqual([
      { srcXmlid: 'dk_coa_1010', destXmlid: 'dk_coa_1100' },
      { srcXmlid: 'dk_coa_1610', destXmlid: 'dk_coa_1650' },
    ]);
  });

  test('tax_s1 is the 25% Danish sale tax with four repartition lines', () => {
    const tax = DK_TAXES.find((row) => row.xmlid === 'tax_s1');
    expect(tax?.sequence).toBe(5);
    expect(tax?.name).toEqual({ en_US: 'S_DK_25' });
    expect(tax?.amount).toBe('25.0');
    expect(tax?.amountType).toBe('percent');
    expect(tax?.typeTaxUse).toBe('sale');
    expect(tax?.active).toBe(true);
    expect(tax?.taxGroupXmlid).toBeNull();
    expect(tax?.fiscalPositionXmlids).toEqual([
      'fiscal_position_template_eu',
      'fiscal_position_template_dk_vat',
    ]);
    expect(tax?.repartitionLines).toEqual([
      {
        repartitionType: 'base',
        documentType: 'invoice',
        factorPercent: '100',
        useInTaxClosing: null,
        tagNames: [],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        factorPercent: '100',
        useInTaxClosing: null,
        tagNames: ['UM'],
        accountXmlid: 'dk_coa_7680',
      },
      {
        repartitionType: 'base',
        documentType: 'refund',
        factorPercent: '100',
        useInTaxClosing: null,
        tagNames: [],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        factorPercent: '100',
        useInTaxClosing: null,
        tagNames: ['UM'],
        accountXmlid: 'dk_coa_7680',
      },
    ]);
  });

  test('every tax tag name is the distinct set of repartition tags', () => {
    expect(DK_TAX_TAG_NAMES).toEqual([
      'UM',
      'R-C-UR',
      'R-B-MR',
      'R-B-UR',
      'R-C-MR',
      'R-D-MR',
      'KM',
      'R-A-V',
      'MVU',
      'R-A-Y',
      'MYUOB',
    ]);
  });
});

describe('DK chart template defaults', () => {
  test('code digits and every company default of template_dk.py', () => {
    const defaults = dkChartTemplateDefaults();
    expect(defaults.codeDigits).toBe('6');
    expect(Object.keys(defaults.company)).toHaveLength(19);
    expect(defaults.company['angloSaxonAccounting']).toEqual({ kind: 'literal', value: true });
    expect(defaults.company['accountFiscalCountryId']).toEqual({
      kind: 'ref',
      model: 'res.country',
      xmlid: 'base.dk',
    });
    expect(defaults.company['bankAccountCodePrefix']).toEqual({ kind: 'literal', value: '6480' });
    expect(defaults.company['cashAccountCodePrefix']).toEqual({ kind: 'literal', value: '6470' });
    expect(defaults.company['transferAccountId']).toEqual({
      kind: 'ref',
      model: 'account.account',
      xmlid: 'dk_coa_64809',
    });
    expect(defaults.company['accountSaleTaxId']).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'tax_s1',
    });
    expect(defaults.company['accountPurchaseTaxId']).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'tax_k1',
    });
    expect(defaults.company['restrictiveAuditTrail']).toEqual({ kind: 'literal', value: true });
  });

  test('a bundle missing a referenced target fails closed', () => {
    expect(() =>
      dkChartTemplateDefaults(DK_ACCOUNTS.filter((a) => a.xmlid !== 'dk_coa_1010')),
    ).toThrow('unknown_template_default_target: company.incomeAccountId');
  });

  test('the utility bank accounts carry tag 6480 only on the DK template', () => {
    expect(utilityBankAccountTag('dk')).toBe('l10n_dk.account_tag_6480');
    expect(utilityBankAccountTag('fr')).toBeNull();
    expect(() => utilityBankAccountTag('dk', [])).toThrow(
      'unknown_template_default_target: l10n_dk.account_tag_6480',
    );
  });
});

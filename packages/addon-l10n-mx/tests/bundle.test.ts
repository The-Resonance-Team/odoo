import { describe, expect, test } from 'bun:test';

import {
  MX_ACCOUNTS,
  MX_ACCOUNT_TAGS,
  MX_ASSETS,
  MX_COUNTS,
  MX_DEPRECIATION_MODELS,
  MX_FISCAL_POSITIONS,
  MX_PROVENANCE,
  MX_TAXES,
  MX_TAX_GROUPS,
  MX_UOMS,
} from '@odoo/addon-l10n-mx';

const accountXmlids = new Set(MX_ACCOUNTS.map((account) => account.xmlid));

describe('MX chart bundle', () => {
  test('pins every generated count', () => {
    expect(MX_COUNTS).toEqual({
      accountRows: 324,
      accountTags: 2,
      taxGroups: 14,
      fiscalPositions: 5,
      taxes: 33,
      repartitionLines: 138,
      tagNames: 45,
      fiscalPositionLinks: 15,
      taxAlternatives: 7,
      assets: 9,
      depreciationModels: 5,
      uoms: 3,
    });
    expect(MX_ACCOUNTS).toHaveLength(324);
    expect(MX_ACCOUNT_TAGS).toHaveLength(2);
    expect(MX_TAX_GROUPS).toHaveLength(14);
    expect(MX_FISCAL_POSITIONS).toHaveLength(5);
    expect(MX_TAXES).toHaveLength(33);
    expect(MX_ASSETS).toHaveLength(9);
    expect(MX_DEPRECIATION_MODELS).toHaveLength(5);
    expect(MX_UOMS).toHaveLength(3);
  });

  test('keeps its provenance', () => {
    expect(MX_PROVENANCE.module).toBe('l10n_mx');
    expect(MX_PROVENANCE.template).toBe('mx');
    expect(MX_PROVENANCE.odooCommit).toBe('67611077d3ee');
  });

  test('has a closed account hierarchy with unique xmlids and codes', () => {
    expect(accountXmlids.size).toBe(MX_ACCOUNTS.length);
    const codes = new Set(MX_ACCOUNTS.map((account) => account.code));
    expect(codes.size).toBe(MX_ACCOUNTS.length);
    for (const account of MX_ACCOUNTS) {
      expect(account.code).not.toBeNull();
      if (account.parentXmlid) expect(accountXmlids.has(account.parentXmlid)).toBe(true);
    }
  });

  test('tags only the two balance tags on accounts', () => {
    const known = new Set(MX_ACCOUNT_TAGS.map((tag) => tag.xmlid));
    expect([...known].sort()).toEqual(['tag_credit_balance_account', 'tag_debit_balance_account']);
    for (const account of MX_ACCOUNTS) {
      for (const tag of account.tagXmlids) expect(known.has(tag)).toBe(true);
    }
    const debit = MX_ACCOUNTS.filter((a) => a.tagXmlids.includes('tag_debit_balance_account'));
    const credit = MX_ACCOUNTS.filter((a) => a.tagXmlids.includes('tag_credit_balance_account'));
    expect(debit).toHaveLength(102);
    expect(credit).toHaveLength(39);
  });

  test('tax groups are Mexican; positions are four MX and one foreign', () => {
    for (const group of MX_TAX_GROUPS) expect(group.countryCode).toBe('MX');
    expect(MX_FISCAL_POSITIONS.filter((p) => p.countryCode === 'MX')).toHaveLength(4);
    expect(MX_FISCAL_POSITIONS.filter((p) => p.countryCode === null)).toHaveLength(1);
    expect(MX_FISCAL_POSITIONS.map((p) => p.sequence).sort((a, b) => a - b)).toEqual([
      10, 20, 30, 40, 50,
    ]);
  });

  test('every tax reference resolves inside the bundle', () => {
    const groups = new Set(MX_TAX_GROUPS.map((group) => group.xmlid));
    const positions = new Set(MX_FISCAL_POSITIONS.map((position) => position.xmlid));
    const taxes = new Set(MX_TAXES.map((tax) => tax.xmlid));
    let repartitionLines = 0;
    let tagNames = 0;
    let positionLinks = 0;
    let alternatives = 0;
    for (const tax of MX_TAXES) {
      if (tax.taxGroupXmlid) expect(groups.has(tax.taxGroupXmlid)).toBe(true);
      for (const position of tax.fiscalPositionXmlids) {
        expect(positions.has(position)).toBe(true);
        positionLinks += 1;
      }
      for (const alternative of tax.originalTaxIds) {
        expect(taxes.has(alternative)).toBe(true);
        alternatives += 1;
      }
      for (const line of tax.repartitionLines) {
        repartitionLines += 1;
        tagNames += line.tagNames.length;
        if (line.accountXmlid) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
      }
    }
    expect(repartitionLines).toBe(MX_COUNTS.repartitionLines);
    expect(tagNames).toBe(MX_COUNTS.tagNames);
    expect(positionLinks).toBe(MX_COUNTS.fiscalPositionLinks);
    expect(alternatives).toBe(MX_COUNTS.taxAlternatives);
  });

  test('asset and depreciation references resolve', () => {
    const models = new Set(MX_DEPRECIATION_MODELS.map((model) => model.xmlid));
    for (const asset of MX_ASSETS) {
      expect(accountXmlids.has(asset.accountDepreciationXmlid as string)).toBe(true);
      expect(accountXmlids.has(asset.accountDepreciationExpenseXmlid as string)).toBe(true);
    }
    for (const account of MX_ACCOUNTS) {
      if (account.depreciationModelXmlid) {
        expect(models.has(account.depreciationModelXmlid)).toBe(true);
      }
    }
  });

  test('keeps exact SAT decimals and tax selections', () => {
    const tax12 = MX_TAXES.find((tax) => tax.xmlid === 'tax12');
    const tax7 = MX_TAXES.find((tax) => tax.xmlid === 'tax7');
    expect(tax12?.amount).toBe('16.0');
    expect(tax7?.amount).toBe('-10.666666666667');
    expect(tax7?.l10nMxFactorType).toBe('Tasa');
    expect(tax7?.l10nMxTaxType).toBe('iva');
  });

  test('spot-checks faithful rows and Odoo data quirks', () => {
    const foreignBanks = MX_ACCOUNTS.find((account) => account.xmlid === 'cuenta102_02');
    expect(foreignBanks).toMatchObject({
      parentXmlid: 'account_subgroup_bancos_extranjeros',
      code: '102.02.01',
      accountType: 'asset_current',
      reconcile: true,
      tagXmlids: ['tag_debit_balance_account'],
      name: {
        en_US: 'Foreign currency bank transfers',
        es: 'Transferencias bancarias moneda extranjera',
      },
    });
    // Odoo's own CSV gives MX Domestic the Spanish name "Cliente extranjero"
    // (foreign customer); a faithful copy keeps the quirk.
    const domestic = MX_FISCAL_POSITIONS.find(
      (position) => position.xmlid === 'l10n_mx_domestic_fiscal_position',
    );
    expect(domestic?.name).toEqual({ en_US: 'MX Domestic', es: 'Cliente extranjero' });
    const foreign = MX_FISCAL_POSITIONS.find(
      (position) => position.xmlid === 'account_fiscal_position_foreign',
    );
    expect(foreign?.countryCode).toBeNull();
    expect(foreign?.sequence).toBe(20);
    const tax12 = MX_TAXES.find((tax) => tax.xmlid === 'tax12');
    expect(tax12?.cashBasisTransitionAccountXmlid).toBe('cuenta209_01');
    expect(tax12?.repartitionLines).toHaveLength(4);
    expect(tax12?.repartitionLines[1]).toEqual({
      repartitionType: 'tax',
      documentType: 'invoice',
      factorPercent: '100',
      accountXmlid: 'cuenta208_01',
      tagNames: [],
    });
  });

  test('carries the Mexican service units of measure', () => {
    expect(MX_UOMS.map((uom) => [uom.name, uom.relativeFactor])).toEqual([
      ['Service Unit', 1],
      ['Activity', 1],
      ['Job', 1],
    ]);
  });
});

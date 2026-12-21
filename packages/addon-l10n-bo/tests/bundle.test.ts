import { describe, expect, test } from 'bun:test';

import {
  BO_ACCOUNTS,
  BO_COUNTS,
  BO_FISCAL_POSITIONS,
  BO_PROVENANCE,
  BO_TAG_NAMES,
  BO_TAXES,
  BO_TAX_GROUPS,
} from '@odoo/addon-l10n-bo';

describe('BO chart bundle (pinned odoo-old 67611077d3ee)', () => {
  test('pins the audited counts', () => {
    expect(BO_COUNTS).toEqual({
      accountRows: 127,
      taxGroups: 9,
      fiscalPositions: 3,
      taxes: 27,
      percentTaxes: 17,
      divisionTaxes: 7,
      groupTaxes: 3,
      repartitionLines: 96,
      taxAccountRefs: 32,
      uniqueTaxAccounts: 7,
      tagNames: 19,
      childrenLinks: 10,
      fiscalPositionLinks: 0,
      originalTaxLinks: 0,
      priceIncludedTaxes: 2,
      priceExcludedTaxes: 5,
      isBaseAffectedExplicit: 2,
      includeBaseAmountTaxes: 7,
    });
    expect(BO_PROVENANCE.odooCommit).toBe('67611077d3ee');
    expect(BO_PROVENANCE.module).toBe('l10n_bo');
  });

  test('carries every account with a unique xmlid and a code of at most six characters', () => {
    expect(BO_ACCOUNTS).toHaveLength(127);
    expect(new Set(BO_ACCOUNTS.map((row) => row.xmlid)).size).toBe(127);
    for (const account of BO_ACCOUNTS) {
      expect(account.code.length).toBeLessThanOrEqual(6);
      expect(account.code).toMatch(/^[0-9]+$/);
    }
    expect(BO_ACCOUNTS.find((row) => row.xmlid === 'l10n_bo_1112')).toEqual({
      xmlid: 'l10n_bo_1112',
      name: { en_US: 'Petty Cash', es: 'Fondo fijo' },
      code: '1112',
      accountType: 'asset_cash',
      tagXmlids: [],
      reconcile: false,
      nonTrade: null,
      parentXmlid: null,
    });
    expect(BO_ACCOUNTS.find((row) => row.xmlid === 'l10n_bo_11211')).toMatchObject({
      code: '11211',
      accountType: 'asset_receivable',
      tagXmlids: ['account.account_tag_operating'],
      reconcile: true,
    });
  });

  test('carries the nine BO tax groups', () => {
    expect(BO_TAX_GROUPS).toHaveLength(9);
    for (const group of BO_TAX_GROUPS) expect(group.countryCode).toBe('BO');
    expect(BO_TAX_GROUPS.find((row) => row.xmlid === 'tax_group_iva_13')).toEqual({
      xmlid: 'tax_group_iva_13',
      name: { en_US: 'IVA 13%' },
      countryCode: 'BO',
    });
    expect(BO_TAX_GROUPS.find((row) => row.xmlid === 'tax_group_iva_mixed')?.name).toEqual({
      en_US: 'IVA Mixed',
      es: 'IVA Mixto',
    });
  });

  test('carries the three fiscal positions, the international one without a country', () => {
    expect(BO_FISCAL_POSITIONS.map((row) => [row.xmlid, row.sequence, row.countryCode])).toEqual([
      ['l10n_bo_domestic', 10, 'BO'],
      ['l10n_bo_domestic_consumer', 20, 'BO'],
      ['l10n_bo_international', 30, null],
    ]);
    for (const position of BO_FISCAL_POSITIONS) {
      expect(position.autoApply).toBe(true);
      expect(position.vatRequired).toBe(false);
    }
  });

  test('carries the 27 taxes with their repartition lines', () => {
    expect(BO_TAXES).toHaveLength(27);
    expect(BO_TAXES.filter((tax) => tax.amountType === 'percent')).toHaveLength(17);
    expect(BO_TAXES.filter((tax) => tax.amountType === 'division')).toHaveLength(7);
    expect(BO_TAXES.filter((tax) => tax.amountType === 'group')).toHaveLength(3);
    expect(BO_TAXES.find((tax) => tax.xmlid === 'l10n_bo_iva_13_sale')).toEqual({
      xmlid: 'l10n_bo_iva_13_sale',
      name: { en_US: '13%' },
      description: { en_US: 'IVA 13%' },
      invoiceLabel: null,
      amount: '13.0',
      amountType: 'division',
      typeTaxUse: 'sale',
      taxGroupXmlid: 'tax_group_iva_13',
      isBaseAffected: null,
      childrenTaxXmlids: [],
      includeBaseAmount: true,
      priceIncludeOverride: 'tax_included',
      fiscalPositionXmlids: [],
      originalTaxXmlids: [],
      repartitionLines: [
        {
          repartitionType: 'base',
          documentType: 'invoice',
          factorPercent: '100',
          useInTaxClosing: null,
          tagNames: ['IVA 13'],
          accountXmlid: null,
        },
        {
          repartitionType: 'tax',
          documentType: 'invoice',
          factorPercent: '100',
          useInTaxClosing: null,
          tagNames: ['IVA 13', 'IVA 19'],
          accountXmlid: 'l10n_bo_2135',
        },
        {
          repartitionType: 'base',
          documentType: 'refund',
          factorPercent: '100',
          useInTaxClosing: null,
          tagNames: ['IVA 27'],
          accountXmlid: null,
        },
        {
          repartitionType: 'tax',
          documentType: 'refund',
          factorPercent: '100',
          useInTaxClosing: null,
          tagNames: ['IVA 27', 'IVA 30'],
          accountXmlid: 'l10n_bo_2135',
        },
      ],
    });
  });

  test('group taxes carry no amount and no repartition lines', () => {
    for (const tax of BO_TAXES.filter((row) => row.amountType === 'group')) {
      expect(tax.amount).toBeNull();
      expect(tax.repartitionLines).toEqual([]);
      expect(tax.childrenTaxXmlids.length).toBeGreaterThan(0);
    }
    expect(BO_TAXES.find((tax) => tax.xmlid === 'l10n_bo_iva_13_sale')?.amount).toBe('13.0');
  });

  test('every tax reference resolves inside the bundle', () => {
    const taxXmlids = new Set(BO_TAXES.map((tax) => tax.xmlid));
    const groupXmlids = new Set(BO_TAX_GROUPS.map((group) => group.xmlid));
    const accountXmlids = new Set(BO_ACCOUNTS.map((account) => account.xmlid));
    const positionXmlids = new Set(BO_FISCAL_POSITIONS.map((position) => position.xmlid));
    for (const tax of BO_TAXES) {
      if (tax.taxGroupXmlid) expect(groupXmlids.has(tax.taxGroupXmlid)).toBe(true);
      for (const child of tax.childrenTaxXmlids) expect(taxXmlids.has(child)).toBe(true);
      for (const original of tax.originalTaxXmlids) expect(taxXmlids.has(original)).toBe(true);
      for (const position of tax.fiscalPositionXmlids) {
        expect(positionXmlids.has(position)).toBe(true);
      }
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('the tag names are the distinct repartition tags in first-seen order', () => {
    expect(BO_TAG_NAMES).toHaveLength(19);
    expect(new Set(BO_TAG_NAMES).size).toBe(19);
    expect(BO_TAG_NAMES.slice(0, 3)).toEqual(['IVA 13', 'IVA 19', 'IVA 27']);
  });
});

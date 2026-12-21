import { describe, expect, test } from 'bun:test';

import {
  AE_ACCOUNTS,
  AE_COUNTRY_GROUPS,
  AE_COUNTS,
  AE_DEPRECIATION_MODELS,
  AE_FISCAL_POSITIONS,
  AE_TAG_NAMES,
  AE_TAXES,
  AE_TAX_GROUPS,
} from '@odoo/addon-l10n-ae';

const accountXmlids = new Set(AE_ACCOUNTS.map((row) => row.xmlid));
const taxXmlids = new Set(AE_TAXES.map((row) => row.xmlid));
const groupXmlids = new Set(AE_TAX_GROUPS.map((row) => row.xmlid));
const fiscalPositionXmlids = new Set(AE_FISCAL_POSITIONS.map((row) => row.xmlid));
const depreciationXmlids = new Set(AE_DEPRECIATION_MODELS.map((row) => row.xmlid));

describe('AE chart bundle fidelity (l10n_ae, pinned odoo-old 67611077d3ee)', () => {
  test('counts: 239 accounts, 5 depreciation models, 5 groups, 9 positions, 18 taxes', () => {
    expect(AE_ACCOUNTS).toHaveLength(239);
    expect(AE_DEPRECIATION_MODELS).toHaveLength(5);
    expect(AE_TAX_GROUPS).toHaveLength(5);
    expect(AE_FISCAL_POSITIONS).toHaveLength(9);
    expect(AE_COUNTRY_GROUPS).toHaveLength(1);
    expect(AE_TAXES).toHaveLength(18);
    expect(AE_TAXES.filter((t) => t.amountType === 'percent')).toHaveLength(17);
    expect(AE_TAXES.filter((t) => t.amountType === 'division')).toHaveLength(1);
    expect(AE_TAXES.filter((t) => t.amountType === 'group')).toHaveLength(0);
    expect(AE_TAXES.flatMap((t) => t.repartitionLines)).toHaveLength(76);
    expect(AE_TAG_NAMES).toHaveLength(26);
    expect(AE_COUNTS).toMatchObject({
      accountRows: 239,
      depreciationModels: 5,
      taxGroups: 5,
      fiscalPositions: 9,
      countryGroups: 1,
      taxes: 18,
      percentTaxes: 17,
      divisionTaxes: 1,
      groupTaxes: 0,
      repartitionLines: 76,
      tagNames: 26,
      filiationLinks: 0,
      alternativeLinks: 8,
      fiscalPositionLinks: 22,
    });
  });

  test('the GCC country group is the one res.country.group of the data file', () => {
    expect(AE_COUNTRY_GROUPS).toEqual([
      {
        xmlid: 'gcc_countries_group',
        code: 'GCC-VAT',
        name: { en_US: 'GCC VAT implementing States' },
        countryCodes: ['AE', 'SA', 'BH'],
      },
    ]);
  });

  test('every tax group and fiscal position is AE-scoped as the CSV says', () => {
    for (const group of AE_TAX_GROUPS) expect(group.countryCode).toBe('AE');
    expect(AE_FISCAL_POSITIONS.map((p) => p.countryCode)).toEqual([
      'AE',
      'AE',
      'AE',
      'AE',
      'AE',
      'AE',
      'AE',
      'AE',
      null,
    ]);
    const byXmlid = new Map(AE_FISCAL_POSITIONS.map((p) => [p.xmlid, p]));
    expect(byXmlid.get('account_fiscal_position_dubai')?.sequence).toBe(10);
    expect(byXmlid.get('account_fiscal_position_uae')?.sequence).toBe(75);
    expect(byXmlid.get('account_fiscal_position_non_uae_countries')?.sequence).toBe(80);
    expect(byXmlid.get('account_fiscal_position_dubai')?.stateXmlids).toEqual(['base.state_ae_du']);
  });

  test('tag names are exactly the distinct repartition tag names, first-seen order', () => {
    const distinct = new Set(
      AE_TAXES.flatMap((t) => t.repartitionLines.flatMap((l) => l.tagNames)),
    );
    expect([...distinct]).toEqual([...AE_TAG_NAMES]);
  });

  test('every reference resolves inside the bundle', () => {
    for (const account of AE_ACCOUNTS) {
      if (account.parentXmlid) expect(accountXmlids.has(account.parentXmlid)).toBe(true);
      if (account.depreciationModelXmlid) {
        expect(depreciationXmlids.has(account.depreciationModelXmlid)).toBe(true);
      }
    }
    for (const tax of AE_TAXES) {
      if (tax.taxGroupXmlid) expect(groupXmlids.has(tax.taxGroupXmlid)).toBe(true);
      for (const child of tax.childrenTaxXmlids) expect(taxXmlids.has(child)).toBe(true);
      for (const original of tax.originalTaxXmlids) expect(taxXmlids.has(original)).toBe(true);
      for (const fp of tax.fiscalPositionXmlids) {
        expect(fiscalPositionXmlids.has(fp)).toBe(true);
      }
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(accountXmlids.has(line.accountXmlid)).toBe(true);
      }
    }
  });

  test('the import tax is the only division tax, price-included and base-included', () => {
    const imports = AE_TAXES.filter((t) => t.amountType === 'division');
    expect(imports.map((t) => t.xmlid)).toEqual(['uae_import_tax']);
    const tax = imports[0];
    expect(tax.amount).toBe('100.0');
    expect(tax.includeBaseAmount).toBe(true);
    expect(tax.priceIncludeOverride).toBe('tax_included');
    expect(tax.repartitionLines.map((l) => l.accountXmlid)).toEqual([
      null,
      'uae_account_420400',
      null,
      'uae_account_420400',
    ]);
    for (const other of AE_TAXES.filter((t) => t.amountType !== 'division')) {
      expect(other.includeBaseAmount).toBe(false);
      expect(other.priceIncludeOverride).toBeNull();
    }
  });

  test('postponed and reverse-charge taxes keep their negative offset tax lines', () => {
    const negative = AE_TAXES.flatMap((t) =>
      t.repartitionLines
        .filter((line) => line.factorPercent === '-100')
        .map((line) => [t.xmlid, line.repartitionType, line.documentType, line.accountXmlid]),
    );
    expect(negative).toEqual([
      ['uae_purchase_postponed_tax', 'tax', 'invoice', 'uae_account_220201'],
      ['uae_purchase_postponed_tax', 'tax', 'refund', 'uae_account_220201'],
      ['uae_purchase_tax_reverse_charge', 'tax', 'invoice', 'uae_account_220200'],
      ['uae_purchase_tax_reverse_charge', 'tax', 'refund', 'uae_account_220200'],
    ]);
    const postponed = AE_TAXES.find((t) => t.xmlid === 'uae_purchase_postponed_tax');
    expect(postponed?.repartitionLines).toHaveLength(6);
    expect(postponed?.repartitionLines[0]?.tagNames).toEqual(['6B', '10B']);
    const reverse = AE_TAXES.find((t) => t.xmlid === 'uae_purchase_tax_reverse_charge');
    expect(reverse?.taxGroupXmlid).toBeNull();
    expect(reverse?.originalTaxXmlids).toEqual(['uae_purchase_tax_5']);
    expect(reverse?.repartitionLines[0]?.tagNames).toEqual(['3B', '10B']);
  });

  test('no invented dates: taxes carry no effective dates', () => {
    for (const tax of AE_TAXES) {
      expect(tax).not.toHaveProperty('effectiveFrom');
      expect(tax).not.toHaveProperty('effectiveTo');
    }
  });
});

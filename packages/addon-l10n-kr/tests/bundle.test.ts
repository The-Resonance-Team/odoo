import { describe, expect, test } from 'bun:test';

import {
  KR_ACCOUNTS,
  KR_COUNTS,
  KR_DEPRECIATION_MODELS,
  KR_FISCAL_POSITIONS,
  KR_TAGS,
  KR_TAXES,
  KR_TAX_GROUPS,
  KR_TAG_NAMES,
} from '@odoo/addon-l10n-kr';

describe('KR bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 254 accounts, 4 depreciation models, 6 groups, 4 positions, 20 taxes, 88 lines, 31 tags', () => {
    expect(KR_ACCOUNTS).toHaveLength(254);
    expect(KR_DEPRECIATION_MODELS).toHaveLength(4);
    expect(KR_TAX_GROUPS).toHaveLength(6);
    expect(KR_FISCAL_POSITIONS).toHaveLength(4);
    expect(KR_TAXES).toHaveLength(20);
    expect(KR_TAXES.filter((tax) => tax.amountType === 'percent')).toHaveLength(19);
    expect(KR_TAXES.filter((tax) => tax.amountType === 'group')).toHaveLength(1);
    expect(KR_TAXES.flatMap((tax) => tax.repartitionLines)).toHaveLength(88);
    expect(KR_TAGS).toHaveLength(31);
    expect(KR_TAG_NAMES).toHaveLength(29);
    expect(KR_COUNTS).toMatchObject({
      accountRows: 254,
      taxes: 20,
      repartitionLines: 88,
      filiationLinks: 2,
      alternativeLinks: 6,
      fiscalPositionLinks: 12,
    });
  });

  test('every tax tag name is a KR tax tag row, and the rows split 2 accounts / 29 taxes', () => {
    const taxTagNames = new Set(
      KR_TAGS.filter((tag) => tag.applicability === 'taxes').map((tag) => tag.name),
    );
    expect(taxTagNames.size).toBe(29);
    expect([...taxTagNames].sort()).toEqual([...KR_TAG_NAMES].sort());
    expect(KR_TAGS.filter((tag) => tag.applicability === 'accounts')).toHaveLength(2);
    for (const tag of KR_TAGS) expect(tag.countryCode).toBe('KR');
  });

  test('the import tax is a group with no amount and two children', () => {
    const importTax = KR_TAXES.find((tax) => tax.xmlid === 'l10n_kr_Purchase_10_im');
    expect(importTax).toBeDefined();
    expect(importTax!.amountType).toBe('group');
    expect(importTax!.amount).toBeNull();
    expect(importTax!.repartitionLines).toHaveLength(0);
    expect(importTax!.childrenTaxXmlids).toEqual([
      'l10n_kr_Purchase_sub_base',
      'l10n_kr_Purchase_10_im_c',
    ]);
    expect(importTax!.fiscalPositionXmlids).toEqual(['l10n_kr_overseas']);
  });

  test('six simplified-regime taxes are inactive and two taxes are price-included', () => {
    const inactive = KR_TAXES.filter((tax) => !tax.active).map((tax) => tax.xmlid);
    expect(inactive.sort()).toEqual([
      'l10n_kr_Purchase_simp',
      'l10n_kr_Sale_simp_15',
      'l10n_kr_Sale_simp_20',
      'l10n_kr_Sale_simp_25',
      'l10n_kr_Sale_simp_30',
      'l10n_kr_Sale_simp_40',
    ]);
    const included = KR_TAXES.filter((tax) => tax.priceIncludeOverride === 'tax_included');
    expect(included.map((tax) => tax.xmlid).sort()).toEqual([
      'l10n_kr_Purchase_3_dp',
      'l10n_kr_Purchase_4_dp',
    ]);
  });

  test('tax groups and fiscal positions carry the KR country and template values', () => {
    for (const group of KR_TAX_GROUPS) expect(group.countryCode).toBe('KR');
    const subBase = KR_TAX_GROUPS.find((group) => group.xmlid === 'tax_group_sub_base');
    expect(subBase?.precedingSubtotal).toEqual({
      en_US: 'Before Deduction',
      ko_KR: '차감 전 합계액',
    });
    expect(KR_TAX_GROUPS.filter((group) => group.precedingSubtotal !== null)).toHaveLength(1);
    const positions = Object.fromEntries(KR_FISCAL_POSITIONS.map((fp) => [fp.xmlid, fp]));
    expect(positions['l10n_kr_domestic']).toMatchObject({
      sequence: 10,
      autoApply: true,
      countryCode: 'KR',
    });
    expect(positions['l10n_kr_overseas']).toMatchObject({
      sequence: 20,
      autoApply: true,
      countryCode: null,
    });
    expect(positions['l10n_kr_domestic_zr']?.autoApply).toBe(false);
    expect(positions['l10n_kr_domestic_exempt']?.autoApply).toBe(false);
  });

  test('depreciation models are the four KR templates', () => {
    const models = Object.fromEntries(KR_DEPRECIATION_MODELS.map((row) => [row.xmlid, row]));
    expect(models['l10n_kr_asset_no_depreciation']).toMatchObject({
      method: 'no_depreciation',
      methodNumber: 0,
      methodPeriod: 12,
    });
    expect(models['l10n_kr_asset_5_year_linear']).toMatchObject({
      method: 'linear',
      methodNumber: 5,
      methodPeriod: 12,
      methodProgressFactor: null,
    });
    expect(models['l10n_kr_asset_40_year_linear']?.methodNumber).toBe(40);
  });

  test('account parents and tax repartition accounts resolve inside the bundle', () => {
    const xmlids = new Set(KR_ACCOUNTS.map((account) => account.xmlid));
    for (const account of KR_ACCOUNTS) {
      if (account.parentXmlid) expect(xmlids.has(account.parentXmlid)).toBe(true);
      if (account.depreciationModelXmlid) {
        expect(KR_DEPRECIATION_MODELS.map((row) => row.xmlid)).toContain(
          account.depreciationModelXmlid,
        );
      }
    }
    for (const tax of KR_TAXES) {
      for (const line of tax.repartitionLines) {
        if (line.accountXmlid) expect(xmlids.has(line.accountXmlid)).toBe(true);
      }
    }
    const bank = KR_ACCOUNTS.find((account) => account.xmlid === 'l10n_kr_101140');
    expect(bank?.parentXmlid).toBe('l10n_kr_101100');
    expect(bank?.code).toBe('101140');
  });

  test('no invented dates or rates: the CSV carries no effective dates', () => {
    for (const tax of KR_TAXES) {
      expect(tax).not.toHaveProperty('effectiveFrom');
      expect(tax).not.toHaveProperty('effectiveTo');
    }
  });
});

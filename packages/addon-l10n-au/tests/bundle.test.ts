import { describe, expect, test } from 'bun:test';

import {
  AU_ACCOUNTS,
  AU_ACCOUNT_TAGS,
  AU_COUNTS,
  AU_DEPRECIATION_MODELS,
  AU_FISCAL_POSITIONS,
  AU_TAXES,
  AU_TAX_GROUPS,
  auAccountTagXmlids,
} from '@odoo/addon-l10n-au';

describe('AU bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts match the generator-recorded totals', () => {
    expect(AU_COUNTS).toEqual({
      accountRows: 124,
      accountTags: 3,
      accountTagLinks: 1,
      accountTaxLinks: 44,
      depreciationModels: 6,
      taxGroups: 4,
      fiscalPositions: 4,
      taxes: 38,
      saleTaxes: 11,
      purchaseTaxes: 26,
      noneTaxes: 1,
      percentTaxes: 22,
      divisionTaxes: 8,
      groupTaxes: 8,
      repartitionLines: 122,
      taxTagNames: 27,
      taxAlternativeLinks: 17,
      taxChildrenLinks: 16,
      fiscalPositionLinks: 38,
    });
    expect(AU_ACCOUNTS).toHaveLength(124);
    expect(AU_ACCOUNT_TAGS).toHaveLength(3);
    expect(AU_DEPRECIATION_MODELS).toHaveLength(6);
    expect(AU_TAX_GROUPS).toHaveLength(4);
    expect(AU_FISCAL_POSITIONS).toHaveLength(4);
    expect(AU_TAXES).toHaveLength(38);
  });

  test('account codes are unique, non-empty and five digits', () => {
    const codes = AU_ACCOUNTS.map((account) => account.code);
    expect(codes.every((code) => /^\d{5}$/.test(code))).toBe(true);
    expect(new Set(codes).size).toBe(codes.length);
    expect(new Set(AU_ACCOUNTS.map((account) => account.xmlid)).size).toBe(codes.length);
  });

  test('account tags are the DGST account tag and the two tax tags', () => {
    expect(AU_ACCOUNT_TAGS).toEqual([
      {
        xmlid: 'account_tag_dgst',
        name: { en_US: 'DGST' },
        applicability: 'accounts',
        countryCode: 'AU',
      },
      {
        xmlid: 'service_tag',
        name: { en_US: 'Service' },
        applicability: 'taxes',
        countryCode: 'AU',
      },
      {
        xmlid: 'tax_withheld_tag',
        name: { en_US: 'Tax Withheld' },
        applicability: 'taxes',
        countryCode: 'AU',
      },
    ]);
    expect(auAccountTagXmlids('accounts')).toEqual(['account_tag_dgst']);
    expect(auAccountTagXmlids('taxes')).toEqual(['service_tag', 'tax_withheld_tag']);
  });

  test('the DGST-tagged account is the only account tag link', () => {
    const linked = AU_ACCOUNTS.filter((account) => account.tagXmlids.length > 0);
    expect(linked.map((account) => account.xmlid)).toEqual(['au_21340']);
    expect(linked[0]?.tagXmlids).toEqual(['account_tag_dgst']);
  });

  test('every account tax and depreciation reference resolves', () => {
    const taxes = new Set(AU_TAXES.map((row) => row.xmlid));
    const models = new Set(AU_DEPRECIATION_MODELS.map((model) => model.xmlid));
    for (const account of AU_ACCOUNTS) {
      for (const linked of account.taxXmlids) expect(taxes.has(linked)).toBe(true);
      if (account.depreciationModelXmlid) {
        expect(models.has(account.depreciationModelXmlid)).toBe(true);
      }
    }
  });

  test('tax groups are the four AU GST/withheld groups', () => {
    expect(AU_TAX_GROUPS.map((group) => group.xmlid)).toEqual([
      'tax_group_gst_0',
      'tax_group_gst_10',
      'tax_group_gst_100000000',
      'tax_group_withheld',
    ]);
    expect(AU_TAX_GROUPS.every((group) => group.countryCode === 'AU')).toBe(true);
  });

  test('fiscal positions: domestic AU plus OS and the two TPAR positions', () => {
    expect(AU_FISCAL_POSITIONS.map((fp) => fp.xmlid)).toEqual([
      'l10n_au_domestic_fiscal_position',
      'fiscal_position_os_partner',
      'fiscal_position_tpar_partner',
      'fiscal_position_tpar_partner_no_abn',
    ]);
    expect(AU_FISCAL_POSITIONS[0]?.countryCode).toBe('AU');
    expect(AU_FISCAL_POSITIONS.slice(1).every((fp) => fp.countryCode === null)).toBe(true);
  });

  test('six depreciation models, one per asset life', () => {
    expect(AU_DEPRECIATION_MODELS.map((model) => model.xmlid)).toEqual([
      'asset_no_depreciation',
      'asset_3_year_linear',
      'asset_4_year_linear',
      'asset_5_year_linear',
      'asset_10_year_linear',
      'asset_20_year_linear',
    ]);
    expect(AU_DEPRECIATION_MODELS[0]).toEqual({
      xmlid: 'asset_no_depreciation',
      method: 'no_depreciation',
      methodNumber: 0,
      methodPeriod: 12,
      methodProgressFactor: null,
    });
    expect(AU_DEPRECIATION_MODELS[1]?.methodNumber).toBe(3);
  });
});

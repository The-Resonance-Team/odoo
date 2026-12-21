import { describe, expect, test } from 'bun:test';

import {
  LA_ACCOUNTS,
  LA_COUNTS,
  LA_DEPRECIATION_MODELS,
  LA_FISCAL_POSITIONS,
  LA_PROVENANCE,
  LA_TAG_NAMES,
  LA_TAXES,
  LA_TAX_GROUPS,
} from '@odoo/addon-l10n-la';

const row = <T extends { xmlid: string }>(rows: readonly T[], xmlid: string): T => {
  const found = rows.find((r) => r.xmlid === xmlid);
  if (!found) throw new Error(`missing ${xmlid}`);
  return found;
};

describe('LA bundle counts (pinned odoo-old 67611077d3ee)', () => {
  test('the documented counts are exactly the generated ones', () => {
    expect(LA_PROVENANCE).toMatchObject({ module: 'l10n_la', template: 'la' });
    expect(LA_COUNTS).toEqual({
      accountRows: 543,
      taxGroups: 5,
      fiscalPositions: 3,
      depreciationModels: 6,
      taxes: 19,
      percentTaxes: 17,
      groupTaxes: 2,
      repartitionLines: 72,
      tagNames: 9,
      childrenTaxLinks: 4,
      fiscalPositionLinks: 14,
      reportColumns: 4,
      reportLines: 26,
      reportExpressions: 49,
    });
    expect(LA_ACCOUNTS).toHaveLength(543);
    expect(LA_TAX_GROUPS).toHaveLength(5);
    expect(LA_FISCAL_POSITIONS).toHaveLength(3);
    expect(LA_DEPRECIATION_MODELS).toHaveLength(6);
    expect(LA_TAXES).toHaveLength(19);
    expect(LA_TAG_NAMES).toHaveLength(9);
  });
});

describe('LA accounts (account.account-la.csv)', () => {
  test('xmlids and codes are unique and every parent exists', () => {
    const xmlids = new Set(LA_ACCOUNTS.map((a) => a.xmlid));
    const codes = new Set(LA_ACCOUNTS.map((a) => a.code));
    expect(xmlids.size).toBe(LA_ACCOUNTS.length);
    expect(codes.size).toBe(LA_ACCOUNTS.length);
    for (const account of LA_ACCOUNTS) {
      if (account.parentXmlid !== null) expect(xmlids.has(account.parentXmlid)).toBe(true);
    }
  });

  test('every depreciation model reference is a bundle row', () => {
    const models = new Set(LA_DEPRECIATION_MODELS.map((m) => m.xmlid));
    for (const account of LA_ACCOUNTS) {
      if (account.depreciationModelXmlid !== null) {
        expect(models.has(account.depreciationModelXmlid)).toBe(true);
      }
    }
  });

  test('pins the receivable account and the root cash group', () => {
    expect(row(LA_ACCOUNTS, 'l10n_la_account_1211')).toEqual({
      xmlid: 'l10n_la_account_1211',
      name: {
        en_US: 'Customers - Goods',
        lo_LA: 'ລູກຄ້າ - ຄ່າສິນຄ້າ',
      },
      code: '1211',
      accountType: 'asset_receivable',
      reconcile: true,
      // The CSV leaves non_trade empty.
      nonTrade: null,
      active: true,
      parentXmlid: 'l10n_la_account_121',
      depreciationModelXmlid: null,
      tagXmlids: ['account.account_tag_operating'],
    });
    const root = row(LA_ACCOUNTS, 'l10n_la_account_10');
    expect(root.code).toBe('10');
    expect(root.parentXmlid).toBeNull();
    expect(root.active).toBe(false);
  });

  test('the Odoo-only accounts are carried with their Odoo codes', () => {
    const journalAccounts = LA_ACCOUNTS.filter((a) => !a.xmlid.startsWith('l10n_la_account_'));
    expect(journalAccounts.map((a) => a.xmlid).sort()).toEqual([
      'account_journal_payment_credit_account_id',
      'account_journal_payment_debit_account_id',
    ]);
    expect(row(LA_ACCOUNTS, 'l10n_la_account_999999')).toMatchObject({
      code: '999999',
      accountType: 'equity_unaffected',
      parentXmlid: null,
    });
  });
});

describe('LA tax groups and fiscal positions', () => {
  test('tax groups are Lao and keep their sequence', () => {
    expect(LA_TAX_GROUPS.map((g) => g.sequence)).toEqual([10, 20, 30, 40, 50]);
    expect(LA_TAX_GROUPS.every((g) => g.countryCode === 'LA')).toBe(true);
    expect(row(LA_TAX_GROUPS, 'l10n_la_tax_group_vat_10').name).toEqual({
      en_US: 'VAT 10%',
      lo_LA: 'ອມພ 10%',
    });
  });

  test('pins the three fiscal positions', () => {
    expect(LA_FISCAL_POSITIONS).toEqual([
      {
        xmlid: 'l10n_la_fiscal_position_domestic',
        sequence: 10,
        name: { en_US: 'Domestic', lo_LA: 'ພາຍໃນປະເທດ' },
        autoApply: true,
        countryCode: 'LA',
      },
      {
        xmlid: 'l10n_la_fiscal_position_overseas',
        sequence: 20,
        name: { en_US: 'Overseas', lo_LA: 'ຕ່າງປະເທດ' },
        autoApply: true,
        countryCode: null,
      },
      {
        xmlid: 'l10n_la_fiscal_position_sez',
        sequence: 30,
        name: { en_US: 'Special economic zone', lo_LA: 'ເຂດເສດຖະກິດພິເສດ' },
        autoApply: false,
        countryCode: 'LA',
      },
    ]);
  });
});

describe('LA depreciation models', () => {
  test('pins the six models', () => {
    expect(LA_DEPRECIATION_MODELS.map((m) => m.xmlid)).toEqual([
      'asset_no_depreciation',
      'asset_2_year_linear',
      'asset_5_year_linear',
      'asset_10_year_linear',
      'asset_20_year_linear',
      'asset_50_year_linear',
    ]);
    expect(row(LA_DEPRECIATION_MODELS, 'asset_5_year_linear')).toEqual({
      xmlid: 'asset_5_year_linear',
      method: 'linear',
      methodNumber: 5,
      methodPeriod: 12,
      methodProgressFactor: null,
    });
    expect(row(LA_DEPRECIATION_MODELS, 'asset_no_depreciation')).toMatchObject({
      method: 'no_depreciation',
      methodNumber: 0,
    });
  });
});

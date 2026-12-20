import { describe, expect, test } from 'bun:test';

import {
  FR_ACCOUNTS,
  FR_TAXES,
  BANK_FEES_RECO_ACCOUNT,
  derefAccountTagsTemplate,
  frChartTemplateDefaults,
  frTemplateInheritanceChain,
  isBankFeesRecoAccount,
} from '@odoo/addon-l10n-fr';

describe('template headers and inheritance', () => {
  test('the French templates and their parents', () => {
    expect(frTemplateInheritanceChain('fr')).toEqual(['fr']);
    expect(frTemplateInheritanceChain('fr_comp')).toEqual(['fr', 'fr_comp']);
    expect(frTemplateInheritanceChain('fr_asso')).toEqual(['fr', 'fr_asso']);
    expect(frTemplateInheritanceChain('gf')).toEqual(['fr', 'fr_comp', 'gf']);
  });

  test('fr template data', () => {
    const defaults = frChartTemplateDefaults('fr');
    expect(defaults.template).toEqual({
      code: 'fr',
      name: { en_US: 'General accounting plan' },
      parent: null,
      sequence: null,
      visible: false,
      codeDigits: '6',
    });
  });

  test('fr_comp inherits visibility and adds its own header values', () => {
    const defaults = frChartTemplateDefaults('fr_comp');
    expect(defaults.template.name).toEqual({ en_US: 'Companies accounting plan' });
    expect(defaults.template.parent).toBe('fr');
    expect(defaults.template.sequence).toBe(0);
    // visible comes from the fr parent, the child does not set it.
    expect(defaults.template.visible).toBe(false);
    expect(defaults.template.codeDigits).toBe('6');
  });

  test('fr_asso and the DOM/Monaco templates', () => {
    const asso = frChartTemplateDefaults('fr_asso');
    expect(asso.template.parent).toBe('fr');
    expect(asso.template.sequence).toBeNull();
    expect(asso.template.name).toEqual({ en_US: 'Associations accounting plan' });
    for (const code of ['gf', 'gp', 'mc', 'mq', 're', 'yt'] as const) {
      const defaults = frChartTemplateDefaults(code);
      expect(defaults.template.parent).toBe('fr_comp');
      expect(defaults.template.codeDigits).toBe('6');
      expect(defaults.company).toEqual(frChartTemplateDefaults('fr_comp').company);
    }
    expect(derefAccountTagsTemplate('gf')).toBe('fr_comp');
    expect(derefAccountTagsTemplate('fr_comp')).toBe('fr_comp');
    expect(derefAccountTagsTemplate('fr_asso')).toBe('fr_asso');
  });
});

describe('company defaults', () => {
  test('fr has the 15 declared fields', () => {
    const company = frChartTemplateDefaults('fr').company;
    expect(Object.keys(company)).toHaveLength(15);
    expect(company['accountFiscalCountryId']).toEqual({
      kind: 'ref',
      model: 'res.country',
      xmlid: 'base.fr',
    });
    expect(company['bankAccountCodePrefix']).toEqual({ kind: 'literal', value: '512' });
    expect(company['accountSaleTaxId']).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'tva_normale',
    });
  });

  test('fr_comp merges the parent and its own 22 fields', () => {
    const company = frChartTemplateDefaults('fr_comp').company;
    expect(Object.keys(company)).toHaveLength(22);
    expect(company['receivableAccountId']).toEqual({
      kind: 'ref',
      model: 'account.account',
      xmlid: 'fr_pcg_recv',
    });
    expect(company['accountStockValuationId']).toEqual({
      kind: 'ref',
      model: 'account.account',
      xmlid: 'pcg_31_account',
    });
  });

  test('journals: only fr declares the refund sequence', () => {
    expect(frChartTemplateDefaults('fr').journals).toEqual({
      sale: { refundSequence: { kind: 'literal', value: true } },
      purchase: { refundSequence: { kind: 'literal', value: true } },
    });
    expect(frChartTemplateDefaults('fr_comp').journals).toEqual(
      frChartTemplateDefaults('fr').journals,
    );
    expect(frChartTemplateDefaults('fr_asso').journals['sale']).toBeDefined();
  });
});

describe('account defaults', () => {
  test('fr account stock pair, inherited by fr_comp', () => {
    const fr = frChartTemplateDefaults('fr').accounts;
    expect(Object.keys(fr)).toEqual(['pcg_31_account']);
    expect(fr['pcg_31_account']).toEqual({
      accountStockExpenseId: { kind: 'ref', model: 'account.account', xmlid: 'pcg_601_account' },
      accountStockVariationId: { kind: 'ref', model: 'account.account', xmlid: 'pcg_6031' },
    });
    const comp = frChartTemplateDefaults('fr_comp').accounts;
    expect(Object.keys(comp)).toHaveLength(26);
    expect(comp['pcg_31_account']).toEqual(fr['pcg_31_account']);
    expect(comp['pcg_2011']).toEqual({
      assetDepreciationAccountId: { kind: 'ref', model: 'account.account', xmlid: 'pcg_2801' },
      assetExpenseAccountId: { kind: 'ref', model: 'account.account', xmlid: 'pcg_68111' },
    });
    expect(frChartTemplateDefaults('fr_asso').accounts).toEqual(fr);
  });

  test('every account and tax target of fr_comp exists in the bundle', () => {
    const accountXmlids = new Set(FR_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(FR_TAXES.map((row) => row.xmlid));
    const missing: string[] = [];
    const visit = (
      where: string,
      fields: Record<string, { kind: string; model?: string; xmlid?: string }>,
    ) => {
      for (const [field, value] of Object.entries(fields)) {
        if (value.kind !== 'ref') continue;
        if (value.model === 'account.account' && !accountXmlids.has(value.xmlid as string)) {
          missing.push(`${where}.${field} -> account.account ${value.xmlid}`);
        }
        if (value.model === 'account.tax' && !taxXmlids.has(value.xmlid as string)) {
          missing.push(`${where}.${field} -> account.tax ${value.xmlid}`);
        }
      }
    };
    const defaults = frChartTemplateDefaults('fr_comp');
    visit('company', defaults.company);
    for (const [xmlid, fields] of Object.entries(defaults.accounts))
      visit(`account.${xmlid}`, fields);
    expect(missing).toEqual([]);
  });
});

describe('bank fees reconciliation account', () => {
  test('the exact search predicate', () => {
    expect(BANK_FEES_RECO_ACCOUNT).toEqual({
      code: '627800',
      accountType: 'expense',
      name: 'Other expenses and commissions on services supplied',
    });
    expect(
      isBankFeesRecoAccount({
        code: '627800',
        accountType: 'expense',
        name: 'Other expenses and commissions on services supplied',
      }),
    ).toBe(true);
    expect(
      isBankFeesRecoAccount({ code: '627800', accountType: 'expense', name: 'Bank fees' }),
    ).toBe(false);
  });
});

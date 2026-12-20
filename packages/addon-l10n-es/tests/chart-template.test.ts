import { describe, expect, test } from 'bun:test';

import {
  ES_CHART_TEMPLATES,
  ES_COMMON_ACCOUNT_DEFAULTS,
  ES_COMMON_COMPANY_DEFAULTS,
  ES_COMMON_JOURNAL_DEFAULTS,
  ES_FULL_ACCOUNT_DEFAULTS,
  esChartAccountDefaults,
  esChartParentChain,
  esChartTemplateDefaults,
} from '@odoo/addon-l10n-es';

describe('chart template data', () => {
  test('the six Spanish charts and their parents', () => {
    expect(ES_CHART_TEMPLATES).toEqual({
      es_common: { name: 'Common', parent: null, visible: 0 },
      es_full: { name: 'Complete (2008)', parent: 'es_common' },
      es_pymes: { name: 'SMEs (2008)', parent: 'es_common', sequence: 0 },
      es_assec: { name: 'Non-profit entities (2008)', parent: 'es_common' },
      es_coop_pymes: { name: 'Cooperatives - SMEs (2008)', parent: 'es_common' },
      es_coop_full: { name: 'Cooperatives - Complete (2008)', parent: 'es_coop_pymes' },
    });
  });

  test('the parent chain is root first', () => {
    expect(esChartParentChain('es_common')).toEqual(['es_common']);
    expect(esChartParentChain('es_full')).toEqual(['es_common', 'es_full']);
    expect(esChartParentChain('es_coop_full')).toEqual([
      'es_common',
      'es_coop_pymes',
      'es_coop_full',
    ]);
  });

  test('an unknown chart is an error', () => {
    expect(() => esChartParentChain('es_unknown')).toThrow(
      'unknown Spanish chart template: es_unknown',
    );
  });
});

describe('company defaults', () => {
  test('every Spanish company default is present', () => {
    expect(Object.keys(ES_COMMON_COMPANY_DEFAULTS)).toHaveLength(21);
    expect(ES_COMMON_COMPANY_DEFAULTS.accountFiscalCountryId).toEqual({
      kind: 'ref',
      model: 'res.country',
      xmlid: 'base.es',
    });
    expect(ES_COMMON_COMPANY_DEFAULTS.bankAccountCodePrefix).toEqual({
      kind: 'literal',
      value: '572',
    });
    expect(ES_COMMON_COMPANY_DEFAULTS.accountSaleTaxId).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'account_tax_template_s_iva21b',
    });
  });

  test('a chart merges the common defaults with its own overrides', () => {
    const pymes = esChartTemplateDefaults('es_pymes');
    expect(pymes.data.name).toBe('SMEs (2008)');
    expect(Object.keys(pymes.company)).toHaveLength(21);
    expect(pymes.company.accountPurchaseTaxId).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'account_tax_template_p_iva21_bc',
    });
    expect(esChartTemplateDefaults('es_common').company).toEqual(ES_COMMON_COMPANY_DEFAULTS);
  });

  test('cooperative full inherits through cooperative SMEs', () => {
    const coop = esChartTemplateDefaults('es_coop_full');
    expect(coop.data.parent).toBe('es_coop_pymes');
    expect(coop.company.accountFiscalCountryId).toEqual({
      kind: 'ref',
      model: 'res.country',
      xmlid: 'base.es',
    });
  });

  test('the purchase journal default is the non-deductible account', () => {
    expect(ES_COMMON_JOURNAL_DEFAULTS).toEqual({
      purchase: {
        nonDeductibleAccountId: {
          kind: 'ref',
          model: 'account.account',
          xmlid: 'account_common_544',
        },
      },
    });
    expect(esChartTemplateDefaults('es_assec').journals).toEqual(ES_COMMON_JOURNAL_DEFAULTS);
  });
});

describe('account defaults', () => {
  test('the common chart wires 18 accounts', () => {
    expect(Object.keys(ES_COMMON_ACCOUNT_DEFAULTS)).toHaveLength(18);
    expect(ES_COMMON_ACCOUNT_DEFAULTS.account_common_211).toEqual({
      assetDepreciationAccountId: {
        kind: 'ref',
        model: 'account.account',
        xmlid: 'account_common_2811',
      },
      assetExpenseAccountId: {
        kind: 'ref',
        model: 'account.account',
        xmlid: 'account_common_681',
      },
    });
    expect(ES_COMMON_ACCOUNT_DEFAULTS.account_common_310).toEqual({
      accountStockExpenseId: {
        kind: 'ref',
        model: 'account.account',
        xmlid: 'account_common_601',
      },
      accountStockVariationId: {
        kind: 'ref',
        model: 'account.account',
        xmlid: 'account_common_611',
      },
    });
  });

  test('the complete chart adds account 204 on top of the common ones', () => {
    expect(Object.keys(ES_FULL_ACCOUNT_DEFAULTS)).toEqual(['account_full_204']);
    expect(Object.keys(esChartAccountDefaults('es_full'))).toHaveLength(19);
    expect(Object.keys(esChartAccountDefaults('es_pymes'))).toHaveLength(18);
    expect(esChartAccountDefaults('es_full').account_full_204).toEqual({
      assetDepreciationAccountId: {
        kind: 'ref',
        model: 'account.account',
        xmlid: 'account_common_2800',
      },
      assetExpenseAccountId: {
        kind: 'ref',
        model: 'account.account',
        xmlid: 'account_common_682',
      },
    });
  });
});

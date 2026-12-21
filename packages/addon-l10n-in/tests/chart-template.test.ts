import { describe, expect, test } from 'bun:test';

import {
  IN_CASH_ROUNDING,
  IN_CHART_TEMPLATES,
  IN_COMPANY_DEFAULTS,
  IN_JOURNALS,
  IN_STATE_TINS,
  IN_TAX_GROUPS,
  inFiscalPositions,
  inFiscalTaxXmlIds,
} from '@odoo/addon-l10n-in';

describe('Indian chart template data', () => {
  test('the two chart templates', () => {
    expect(IN_CHART_TEMPLATES).toEqual({
      in: { name: 'Non-Corporate Entities' },
      in_sch3: { name: 'Corporate Entities', parent: 'in', sequence: 2 },
    });
  });

  test('company defaults carry Odoo field names and typed values', () => {
    expect(Object.keys(IN_COMPANY_DEFAULTS).length).toBe(21);
    expect(IN_COMPANY_DEFAULTS.account_fiscal_country_id).toEqual({
      kind: 'ref',
      model: 'res.country',
      xmlid: 'base.in',
    });
    expect(IN_COMPANY_DEFAULTS.account_sale_tax_id).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'sgst_sale_5',
    });
    expect(IN_COMPANY_DEFAULTS.tax_calculation_rounding_method).toEqual({
      kind: 'literal',
      value: 'round_per_line',
    });
    expect(IN_COMPANY_DEFAULTS.fiscalyear_last_month).toEqual({ kind: 'literal', value: '3' });
  });

  test('cash rounding and the self-invoice journal', () => {
    expect(IN_CASH_ROUNDING.cash_rounding_in_half_up!.rounding).toEqual({
      kind: 'literal',
      value: 1,
    });
    expect(IN_JOURNALS.self_invoice).toMatchObject({
      type: { kind: 'literal', value: 'purchase' },
      code: { kind: 'literal', value: 'SELF' },
      sequence: { kind: 'literal', value: 7 },
      l10n_in_self_invoice: { kind: 'literal', value: true },
    });
  });
});

describe('fiscal-position tax ids', () => {
  test('intra and inter states list SGST and IGST for every rate and direction', () => {
    const intra = inFiscalTaxXmlIds('fiscal_position_in_intra_state');
    expect(intra.length).toBe(14);
    expect(intra[0]).toBe('sgst_sale_1');
    expect(intra[7]).toBe('sgst_purchase_1');
    expect(intra.at(-1)).toBe('sgst_purchase_40');
    const inter = inFiscalTaxXmlIds('fiscal_position_in_inter_state');
    expect(inter.length).toBe(14);
    expect(inter[0]).toBe('igst_sale_1');
    expect(inFiscalTaxXmlIds('fiscal_position_in_sez')).toEqual(inter);
  });

  test('export positions add the zero-rate sale taxes and LUT variants', () => {
    const exportIds = inFiscalTaxXmlIds('fiscal_position_in_export');
    expect(exportIds.length).toBe(15);
    expect(exportIds[0]).toBe('igst_sale_1_exp');
    expect(exportIds[7]).toBe('igst_sale_0_exp');
    expect(exportIds[8]).toBe('igst_purchase_1');
    expect(exportIds.at(-1)).toBe('igst_purchase_40');
    expect(inFiscalTaxXmlIds('fiscal_position_in_lut_export')).toEqual([
      ...['1', '2', '5', '12', '18', '28', '40'].map((rate) => `igst_sale_${rate}_exp_lut`),
      'igst_sale_0_exp_lut',
    ]);
    expect(inFiscalTaxXmlIds('fiscal_position_in_lut_sez').at(-1)).toBe('igst_sale_0_sez_lut');
    expect(inFiscalTaxXmlIds('unknown_position')).toEqual([]);
  });
});

describe('fiscal position records', () => {
  test('a main company gets the six positions with the company-state name', () => {
    const positions = inFiscalPositions({
      companyState: { id: 24, name: 'Gujarat' },
      hasParent: false,
      foreignStateId: 999,
    });
    expect(Object.keys(positions)).toEqual([
      'fiscal_position_in_intra_state',
      'fiscal_position_in_inter_state',
      'fiscal_position_in_sez',
      'fiscal_position_in_export',
      'fiscal_position_in_lut_sez',
      'fiscal_position_in_lut_export',
    ]);
    expect(positions.fiscal_position_in_intra_state).toMatchObject({
      name: 'Within Gujarat',
      sequence: 1,
      autoApply: true,
      stateIds: [24],
      countryId: 'base.in',
    });
    expect(positions.fiscal_position_in_inter_state).toMatchObject({
      name: 'Inter State',
      sequence: 2,
      countryGroupId: 'l10n_in.inter_state_group',
    });
    expect(positions.fiscal_position_in_sez!.stateIds).toEqual([999]);
    expect(positions.fiscal_position_in_export!.taxXmlIds.length).toBe(15);
  });

  test('a company without state is named Intra State', () => {
    const positions = inFiscalPositions({
      companyState: null,
      hasParent: false,
      foreignStateId: 999,
    });
    expect(positions.fiscal_position_in_intra_state).toMatchObject({
      name: 'Intra State',
      stateIds: null,
    });
  });

  test('a branch only gets the intra/inter positions, prefixed with its company xmlid', () => {
    const positions = inFiscalPositions({
      companyState: { id: 27, name: 'Maharashtra' },
      hasParent: true,
      foreignStateId: 999,
      branchPrefix: '42_',
    });
    expect(Object.keys(positions)).toEqual([
      '42_fiscal_position_in_intra_state',
      '42_fiscal_position_in_inter_state',
    ]);
    expect(positions['42_fiscal_position_in_intra_state']!.name).toBe('Within Maharashtra');
  });
});

describe('tax groups and state TINs', () => {
  test('the ten Indian tax groups', () => {
    expect(IN_TAX_GROUPS.length).toBe(10);
    expect(IN_TAX_GROUPS[0]).toEqual({
      xmlid: 'sgst_group',
      name: 'SGST/UTGST',
      countryId: 'base.in',
      sequence: null,
    });
    expect(IN_TAX_GROUPS.at(-1)).toEqual({
      xmlid: 'tds_it_act_25_group',
      name: 'TDS',
      countryId: 'base.in',
      sequence: 90,
    });
  });

  test('state TINs map GSTIN prefixes to states', () => {
    expect(IN_STATE_TINS['24']).toBe('base.state_in_gj');
    expect(IN_STATE_TINS['27']).toBe('base.state_in_mh');
    expect(IN_STATE_TINS['96']).toBe('l10n_in.state_in_oc');
    expect(IN_STATE_TINS['97']).toBe('l10n_in.state_in_ot');
    expect(Object.keys(IN_STATE_TINS).length).toBe(38);
  });
});

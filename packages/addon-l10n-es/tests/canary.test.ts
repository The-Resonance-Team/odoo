import { describe, expect, test } from 'bun:test';

import {
  CANARY_FISCAL_POSITION_XMLIDS,
  MAINLAND_ES_EXCLUDED_STATE_CODES,
  MAINLAND_FISCAL_POSITION_XMLIDS,
  canaryTaxSwitchPlan,
  fiscalPositionAutoApplyPlan,
  isCanaryState,
} from '@odoo/addon-l10n-es';

describe('Canary state', () => {
  test('only Tenerife and Gran Canaria are Canary', () => {
    expect(isCanaryState('TF')).toBe(true);
    expect(isCanaryState('GC')).toBe(true);
    expect(isCanaryState('M')).toBe(false);
    expect(isCanaryState('CE')).toBe(false);
    expect(isCanaryState('ML')).toBe(false);
    expect(isCanaryState(null)).toBe(false);
  });

  test('the mainland country group excludes the four territories', () => {
    expect(MAINLAND_ES_EXCLUDED_STATE_CODES).toEqual(['CE', 'ML', 'TF', 'GC']);
  });
});

describe('tax switch plan', () => {
  test('a non-Spanish or stateless company gets no plan', () => {
    expect(canaryTaxSwitchPlan({ fiscalCountryCode: 'FR', stateCode: 'TF' })).toBeNull();
    expect(canaryTaxSwitchPlan({ fiscalCountryCode: 'ES', stateCode: null })).toBeNull();
  });

  test('a Canary company activates IGIC and archives mainland IVA', () => {
    expect(canaryTaxSwitchPlan({ fiscalCountryCode: 'ES', stateCode: 'TF' })).toEqual({
      isCanary: true,
      canaryTaxesActive: true,
      mainlandTaxesActive: false,
      saleTaxXmlid: 'account_tax_template_igic_r_7',
      purchaseTaxXmlid: 'account_tax_template_igic_sop_7',
    });
  });

  test('a mainland company does the opposite', () => {
    expect(canaryTaxSwitchPlan({ fiscalCountryCode: 'ES', stateCode: 'M' })).toEqual({
      isCanary: false,
      canaryTaxesActive: false,
      mainlandTaxesActive: true,
      saleTaxXmlid: 'account_tax_template_s_iva21b',
      purchaseTaxXmlid: 'account_tax_template_p_iva21_bc',
    });
  });
});

describe('fiscal position auto-apply plan', () => {
  test('mainland positions apply off the islands and Canary ones on them', () => {
    const canary = fiscalPositionAutoApplyPlan(true);
    for (const xmlid of MAINLAND_FISCAL_POSITION_XMLIDS) expect(canary[xmlid]).toBe(false);
    for (const xmlid of CANARY_FISCAL_POSITION_XMLIDS) expect(canary[xmlid]).toBe(true);

    const mainland = fiscalPositionAutoApplyPlan(false);
    for (const xmlid of MAINLAND_FISCAL_POSITION_XMLIDS) expect(mainland[xmlid]).toBe(true);
    for (const xmlid of CANARY_FISCAL_POSITION_XMLIDS) expect(mainland[xmlid]).toBe(false);
  });

  test('the four mainland and two Canary positions are the Odoo xmlids', () => {
    expect(MAINLAND_FISCAL_POSITION_XMLIDS).toEqual([
      'l10n_es_domestic_fiscal_position',
      'fp_intra_private',
      'fp_intra',
      'fp_extra',
    ]);
    expect(CANARY_FISCAL_POSITION_XMLIDS).toEqual(['fp_canary_1', 'fp_extra_canary']);
    expect(Object.keys(fiscalPositionAutoApplyPlan(false))).toHaveLength(6);
  });
});

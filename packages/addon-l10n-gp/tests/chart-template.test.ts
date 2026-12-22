import { describe, expect, test } from 'bun:test';

import {
  CHART_TEMPLATE_COUNTRY_FALLBACK,
  GP_CODE_DIGITS,
  GP_TEMPLATE_CODE,
  GP_TEMPLATE_PARENT,
  GP_TEMPLATE_PARENTS,
  accountTagTemplateCode,
  chartTemplateCountryFallback,
  gpChartTemplateData,
  gpFiscalCountry,
  gpParentTemplateChain,
  padTemplateAccountCode,
  parentTemplateChain,
} from '@odoo/addon-l10n-gp';

describe('gp chart template (l10n_fr_account/models/template_gp.py)', () => {
  test('_get_gp_template_data pins code_digits 6 and parent fr_comp', () => {
    // template_gp.py:8-13
    expect(gpChartTemplateData()).toEqual({ codeDigits: '6', parent: 'fr_comp' });
    expect(GP_CODE_DIGITS).toBe('6');
    expect(GP_TEMPLATE_CODE).toBe('gp');
    expect(GP_TEMPLATE_PARENT).toBe('fr_comp');
  });

  test('_get_parent_template walks gp -> fr_comp -> fr', () => {
    // account/models/chart_template.py:1279-1285
    expect(gpParentTemplateChain()).toEqual(['gp', 'fr_comp', 'fr']);
    expect(parentTemplateChain('fr_comp')).toEqual(['fr_comp', 'fr']);
    expect(parentTemplateChain('fr')).toEqual(['fr']);
    expect(parentTemplateChain('unknown')).toEqual([]);
    // a code missing from the mapping stops the walk, like template_mapping.get(code)
    expect(parentTemplateChain('gp', { gp: 'fr_comp' })).toEqual(['gp']);
  });

  test('the pinned mapping is the French chain', () => {
    expect(GP_TEMPLATE_PARENTS).toEqual({ gp: 'fr_comp', fr_comp: 'fr', fr: null });
  });

  test('_deref_account_tags rewrites only gp to fr_comp', () => {
    // template_gp.py:15-18
    expect(accountTagTemplateCode('gp')).toBe('fr_comp');
    expect(accountTagTemplateCode('fr_comp')).toBe('fr_comp');
    expect(accountTagTemplateCode('fr')).toBe('fr');
    expect(accountTagTemplateCode('vn')).toBe('vn');
  });

  test('the inherited fiscal country is France, not Guadeloupe', () => {
    // template_fr_comp.py:21 and template_fr.py:21
    expect(gpFiscalCountry()).toEqual({ xmlid: 'base.fr', code: 'FR' });
  });

  test('code_digits 6 left-pads active account codes only', () => {
    // account/models/chart_template.py:548-553, :461-462
    expect(padTemplateAccountCode('512')).toBe('512000');
    expect(padTemplateAccountCode('512000')).toBe('512000');
    expect(padTemplateAccountCode('5120000')).toBe('5120000');
    expect(padTemplateAccountCode('512', { active: false })).toBe('512');
    expect(padTemplateAccountCode('512', { codeDigits: '3' })).toBe('512');
    expect(padTemplateAccountCode('')).toBe('000000');
  });
});

describe('chart selection fallback (account/models/chart_template.py:41-54)', () => {
  test('Guadeloupe falls back to the French template', () => {
    // used at chart_template.py:150-156, after country.code.lower()
    expect(chartTemplateCountryFallback('GP')).toBe('fr');
    expect(chartTemplateCountryFallback('gp')).toBe('fr');
    expect(chartTemplateCountryFallback('Mq')).toBe('fr');
  });

  test('a country without an entry keeps its own template', () => {
    expect(chartTemplateCountryFallback('DE')).toBe(null);
    expect(chartTemplateCountryFallback('FR')).toBe(null);
    expect(chartTemplateCountryFallback('')).toBe(null);
    expect(chartTemplateCountryFallback(null)).toBe(null);
  });

  test('the table holds the twelve French DROM-COM entries', () => {
    expect(Object.keys(CHART_TEMPLATE_COUNTRY_FALLBACK).sort()).toEqual([
      'bl',
      'gf',
      'gp',
      'mf',
      'mq',
      'nc',
      'pf',
      'pm',
      're',
      'tf',
      'wf',
      'yt',
    ]);
    expect(Object.values(CHART_TEMPLATE_COUNTRY_FALLBACK).every((code) => code === 'fr')).toBe(
      true,
    );
  });
});

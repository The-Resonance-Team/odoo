import { describe, expect, test } from 'bun:test';

import {
  CHART_TEMPLATE_COUNTRY_FALLBACK,
  RE_CODE_DIGITS,
  RE_PARENT_TEMPLATE_CODE,
  RE_TEMPLATE_CODE,
  chartTemplateCountryFallback,
  chartTemplateSelectionCountry,
  derefAccountTagsTemplateCode,
  parentTemplateChain,
  reTemplateData,
} from '@odoo/addon-l10n-re';

describe('Réunion chart template (l10n_fr_account/models/template_re.py:8-18)', () => {
  test('pins the template data', () => {
    expect(reTemplateData()).toEqual({ codeDigits: '6', parent: 'fr_comp' });
    expect([RE_TEMPLATE_CODE, RE_PARENT_TEMPLATE_CODE, RE_CODE_DIGITS]).toEqual([
      're',
      'fr_comp',
      '6',
    ]);
  });

  test('dereferences tags through the French company template', () => {
    expect(derefAccountTagsTemplateCode('re')).toBe('fr_comp');
    expect(derefAccountTagsTemplateCode('fr_comp')).toBe('fr_comp');
    expect(derefAccountTagsTemplateCode('us')).toBe('us');
    // Odoo compares the template code exactly.
    expect(derefAccountTagsTemplateCode('RE')).toBe('RE');
  });

  test('merges the parent chain re -> fr_comp -> fr', () => {
    const mapping = {
      re: { parent: 'fr_comp' },
      fr_comp: { parent: 'fr' },
      fr: {},
    };
    expect(parentTemplateChain(mapping, 're')).toEqual(['re', 'fr_comp', 'fr']);
    expect(parentTemplateChain(mapping, 'fr_comp')).toEqual(['fr_comp', 'fr']);
    expect(parentTemplateChain(mapping, 'unknown')).toEqual([]);
  });

  test('pins the country fallback table', () => {
    expect(CHART_TEMPLATE_COUNTRY_FALLBACK).toEqual({
      gp: 'fr',
      mq: 'fr',
      re: 'fr',
      gf: 'fr',
      yt: 'fr',
      bl: 'fr',
      mf: 'fr',
      pm: 'fr',
      pf: 'fr',
      wf: 'fr',
      tf: 'fr',
      nc: 'fr',
    });
  });

  test('falls back to France for Réunion, case-insensitively', () => {
    expect(chartTemplateCountryFallback('RE')).toBe('fr');
    expect(chartTemplateCountryFallback('re')).toBe('fr');
    expect(chartTemplateCountryFallback('US')).toBeNull();
    expect(chartTemplateCountryFallback(null)).toBeNull();
    expect(chartTemplateCountryFallback(undefined)).toBeNull();
    expect(chartTemplateSelectionCountry('RE')).toBe('fr');
    expect(chartTemplateSelectionCountry('US')).toBe('US');
  });
});

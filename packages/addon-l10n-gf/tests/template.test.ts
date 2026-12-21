import { describe, expect, test } from 'bun:test';

import {
  GF_ACCOUNT_TAG_TEMPLATE_CODE,
  GF_CHART_TEMPLATE_CODE,
  GF_CHART_TEMPLATE_DATA,
  gfAccountTagTemplateCode,
  gfChartTemplateData,
} from '../index';

// Odoo 20 source: l10n_gf has no models/; the gf chart template lives in its
// dependency l10n_fr_account at models/template_gf.py (commit 67611077d3ee).
describe('_get_gf_template_data (template_gf.py:8-13)', () => {
  test('code_digits is the string 6 and the parent is fr_comp', () => {
    expect(gfChartTemplateData()).toEqual({ codeDigits: '6', parent: 'fr_comp' });
    expect(typeof gfChartTemplateData().codeDigits).toBe('string');
  });

  test('the constant carries the same values', () => {
    expect(GF_CHART_TEMPLATE_CODE).toBe('gf');
    expect(GF_CHART_TEMPLATE_DATA).toEqual({ codeDigits: '6', parent: 'fr_comp' });
  });

  test('each call returns a fresh copy of the dict', () => {
    const first = gfChartTemplateData();
    first.parent = 'changed';
    expect(gfChartTemplateData().parent).toBe('fr_comp');
    expect(GF_CHART_TEMPLATE_DATA.parent).toBe('fr_comp');
  });
});

describe('_deref_account_tags gf branch (template_gf.py:15-18)', () => {
  test('gf dereferences the French company chart tags', () => {
    expect(gfAccountTagTemplateCode('gf')).toBe('fr_comp');
    expect(GF_ACCOUNT_TAG_TEMPLATE_CODE).toBe('fr_comp');
  });

  test('every other template code is unchanged', () => {
    for (const code of ['fr', 'fr_comp', 'mq', 'gf_something', '']) {
      expect(gfAccountTagTemplateCode(code)).toBe(code);
    }
  });
});

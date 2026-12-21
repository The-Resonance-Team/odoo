import { describe, expect, test } from 'bun:test';

import {
  MC_PARENT_TEMPLATE_CODE,
  MC_TEMPLATE_CODE,
  mcChartTemplateData,
  mcDerefAccountTagsTemplate,
} from '@odoo/addon-l10n-mc';

describe('mcChartTemplateData (l10n_fr_account template_mc.py:9-15)', () => {
  test('returns exactly the dict of _get_mc_template_data', () => {
    // template_mc.py:12-13: {'code_digits': '6', 'parent': 'fr_comp'}
    expect(mcChartTemplateData()).toEqual({
      codeDigits: '6',
      parentTemplateCode: 'fr_comp',
    });
  });

  test('names the French company chart as parent', () => {
    expect(mcChartTemplateData().parentTemplateCode).toBe(MC_PARENT_TEMPLATE_CODE);
    expect(MC_PARENT_TEMPLATE_CODE).toBe('fr_comp');
  });

  test('returns a fresh object, so a caller cannot mutate shared state', () => {
    const first = mcChartTemplateData();
    const second = mcChartTemplateData();
    expect(first).not.toBe(second);
    expect(first).toEqual(second);
  });
});

describe('mcDerefAccountTagsTemplate (template_mc.py:17-21)', () => {
  test("dereferences 'mc' as 'fr_comp'", () => {
    expect(MC_TEMPLATE_CODE).toBe('mc');
    expect(mcDerefAccountTagsTemplate('mc')).toBe('fr_comp');
  });

  test('passes every other template code through unchanged (super call)', () => {
    for (const code of ['fr_comp', 'fr', 'us', 'vn', 'gb', '']) {
      expect(mcDerefAccountTagsTemplate(code)).toBe(code);
    }
  });

  test('the tag namespace is the same template as the chart parent', () => {
    expect(mcDerefAccountTagsTemplate(MC_TEMPLATE_CODE)).toBe(
      mcChartTemplateData().parentTemplateCode,
    );
  });
});

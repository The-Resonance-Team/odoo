import { describe, expect, test } from 'bun:test';

import {
  MQ_CODE_DIGITS,
  MQ_TEMPLATE_CODE,
  MQ_TEMPLATE_PARENT,
  MQ_TEMPLATE_PARENTS,
  accountTagTemplateCode,
  mqChartTemplateData,
  mqFiscalCountry,
  mqParentTemplateChain,
  padTemplateAccountCode,
  parentTemplateChain,
} from '@odoo/addon-l10n-mq';

describe('mq chart template (l10n_fr_account/models/template_mq.py)', () => {
  test('_get_mq_template_data pins code_digits 6 and parent fr_comp', () => {
    // template_mq.py:8-13
    expect(mqChartTemplateData()).toEqual({ codeDigits: '6', parent: 'fr_comp' });
    expect(MQ_CODE_DIGITS).toBe('6');
    expect(MQ_TEMPLATE_CODE).toBe('mq');
    expect(MQ_TEMPLATE_PARENT).toBe('fr_comp');
  });

  test('_get_parent_template walks mq -> fr_comp -> fr', () => {
    // account/models/chart_template.py:1279-1285
    expect(mqParentTemplateChain()).toEqual(['mq', 'fr_comp', 'fr']);
    expect(parentTemplateChain('fr_comp')).toEqual(['fr_comp', 'fr']);
    expect(parentTemplateChain('fr')).toEqual(['fr']);
    expect(parentTemplateChain('unknown')).toEqual([]);
    // a code missing from the mapping stops the walk, like template_mapping.get(code)
    expect(parentTemplateChain('mq', { mq: 'fr_comp' })).toEqual(['mq']);
  });

  test('the pinned mapping is the French chain', () => {
    expect(MQ_TEMPLATE_PARENTS).toEqual({ mq: 'fr_comp', fr_comp: 'fr', fr: null });
  });

  test('_deref_account_tags rewrites only mq to fr_comp', () => {
    // template_mq.py:15-18
    expect(accountTagTemplateCode('mq')).toBe('fr_comp');
    expect(accountTagTemplateCode('fr_comp')).toBe('fr_comp');
    expect(accountTagTemplateCode('fr')).toBe('fr');
    expect(accountTagTemplateCode('vn')).toBe('vn');
  });

  test('the inherited fiscal country is France, not Martinique', () => {
    // template_fr_comp.py:21 and template_fr.py:21
    expect(mqFiscalCountry()).toEqual({ xmlid: 'base.fr', code: 'FR' });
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

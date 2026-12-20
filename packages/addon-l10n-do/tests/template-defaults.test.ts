import { describe, expect, test } from 'bun:test';

import {
  DO_ACCOUNTS,
  doChartTemplateDefaults,
  type DoTemplateDefaultValue,
} from '@odoo/addon-l10n-do';

const refs = (values: Record<string, DoTemplateDefaultValue>): string[] =>
  Object.entries(values)
    .filter(([, value]) => value.kind === 'ref')
    .map(([field]) => field);

describe('DO chart template defaults (template_do.py:9-44)', () => {
  test('code_digits is 8', () => {
    expect(doChartTemplateDefaults().codeDigits).toBe('8');
  });

  test('the company mapping has 24 fields, 4 literals and 20 xmlid refs', () => {
    const { company } = doChartTemplateDefaults();
    expect(Object.keys(company)).toHaveLength(24);
    expect(refs(company)).toHaveLength(20);
    expect(company['anglo_saxon_accounting']).toEqual({ kind: 'literal', value: true });
    expect(company['account_fiscal_country_id']).toEqual({
      kind: 'ref',
      model: 'res.country',
      xmlid: 'base.do',
    });
    expect(company['account_sale_tax_id']).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'tax_18_sale',
    });
    expect(company['receivable_account_id']).toEqual({
      kind: 'ref',
      model: 'account.account',
      xmlid: 'l10n_do_11030201',
    });
  });

  test('every account ref exists in the shipped bundle', () => {
    const accounts = new Set(DO_ACCOUNTS.map((a) => a.xmlid));
    const { company } = doChartTemplateDefaults();
    for (const value of Object.values(company)) {
      if (value.kind === 'ref' && value.model === 'account.account') {
        expect(accounts.has(value.xmlid)).toBe(true);
      }
    }
  });

  test('a missing target fails closed instead of returning a dangling ref', () => {
    expect(() =>
      doChartTemplateDefaults(DO_ACCOUNTS.filter((a) => a.xmlid !== 'l10n_do_11030210')),
    ).toThrow(/unknown_template_default_target/);
  });
});

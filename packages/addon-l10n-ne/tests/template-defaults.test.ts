import { describe, expect, test } from 'bun:test';

import {
  NE_SYSCEBNL_TAXES,
  NE_TAXES,
  neChartTemplateDefaults,
  type NeTemplateDefaultValue,
} from '@odoo/addon-l10n-ne';

const ref = (model: 'account.tax' | 'res.country', xmlid: string): NeTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

describe('NE chart template defaults (pinned odoo-old 67611077d3ee)', () => {
  test('ne metadata comes from _get_ne_template_data', () => {
    // l10n_ne/models/template_ne.py:8-14
    const defaults = neChartTemplateDefaults('ne');
    expect(defaults.name).toEqual({
      en_US: 'SYSCOHADA for Companies',
      fr_FR: 'SYSCOHADA pour Sociétés',
    });
    expect(defaults.parent).toBe('syscohada');
    expect(defaults.codeDigits).toBe('6');
  });

  test('ne company values come from _get_ne_res_company', () => {
    // l10n_ne/models/template_ne.py:16-26
    const defaults = neChartTemplateDefaults('ne');
    expect(defaults.company).toEqual({
      accountFiscalCountryId: ref('res.country', 'base.ne'),
      accountSaleTaxId: ref('account.tax', 'tva_sale_19'),
      accountPurchaseTaxId: ref('account.tax', 'tva_purchase_19'),
    });
  });

  test('ne_syscebnl metadata and company values', () => {
    // l10n_ne/models/template_ne_syscebnl.py:8-26
    const defaults = neChartTemplateDefaults('ne_syscebnl');
    expect(defaults.name).toEqual({
      en_US: 'SYSCEBNL for Associations',
      fr_FR: 'SYSCEBNL pour Associations',
    });
    expect(defaults.parent).toBe('syscebnl');
    expect(defaults.codeDigits).toBe('6');
    expect(defaults.company).toEqual({
      accountFiscalCountryId: ref('res.country', 'base.ne'),
      accountSaleTaxId: ref('account.tax', 'syscebnl_tva_sale_19'),
      accountPurchaseTaxId: ref('account.tax', 'syscebnl_tva_purchase_19'),
    });
  });

  test('parent company values are kept and NE keys win, like dict.update', () => {
    // template_ne.py:18-25: super() values, then update() with the NE keys.
    const parent = {
      bankAccountCodePrefix: { kind: 'text', value: { en_US: '521' } },
      accountSaleTaxId: ref('account.tax', 'parent_sale_tax'),
    } as const;
    const defaults = neChartTemplateDefaults('ne', parent);
    expect(defaults.company.bankAccountCodePrefix).toEqual(parent.bankAccountCodePrefix);
    expect(defaults.company.accountSaleTaxId).toEqual(ref('account.tax', 'tva_sale_19'));
  });

  test('every referenced tax exists in the matching chart bundle', () => {
    const taxXmlids = (code: 'ne' | 'ne_syscebnl'): ReadonlySet<string> =>
      new Set((code === 'ne' ? NE_TAXES : NE_SYSCEBNL_TAXES).map((tax) => tax.xmlid));
    for (const code of ['ne', 'ne_syscebnl'] as const) {
      const known = taxXmlids(code);
      for (const value of Object.values(neChartTemplateDefaults(code).company)) {
        if (value.kind === 'ref' && value.model === 'account.tax') {
          expect(known.has(value.xmlid)).toBe(true);
        }
      }
    }
  });
});

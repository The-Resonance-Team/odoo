import { describe, expect, test } from 'bun:test';

import {
  TG_CHART,
  TG_SYSCEBNL_CHART,
  TgChartError,
  tgChart,
  type TgChart,
} from '@odoo/addon-l10n-tg';

const thrown = (run: () => unknown): TgChartError => {
  try {
    run();
  } catch (error) {
    return error as TgChartError;
  }
  throw new Error('expected the call to throw');
};

describe('TG chart templates (template_tg.py / template_tg_syscebnl.py)', () => {
  test('pins the tg declaration: SYSCOHADA, parent syscohada, 6 code digits', () => {
    expect(TG_CHART).toMatchObject({
      code: 'tg',
      // template_tg.py:8-14; fr.po:58-59
      name: { en_US: 'SYSCOHADA for Companies', fr_FR: 'SYSCOHADA pour Sociétés' },
      parent: 'syscohada',
      codeDigits: '6',
      countryCode: 'TG',
      // template_tg.py:28-30
      accountSource: {
        module: 'l10n_syscohada',
        templateCode: 'tg',
        model: 'account.account',
      },
      // template_tg.py:16-26
      company: {
        accountFiscalCountryId: 'base.tg',
        accountSaleTaxId: 'tva_sale_18',
        accountPurchaseTaxId: 'tva_purchase_good_18',
      },
    });
  });

  test('pins the tg_syscebnl declaration: SYSCEBNL, parent syscebnl, 6 code digits', () => {
    expect(TG_SYSCEBNL_CHART).toMatchObject({
      code: 'tg_syscebnl',
      // template_tg_syscebnl.py:8-14; fr.po:52-53
      name: { en_US: 'SYSCEBNL for Associations', fr_FR: 'SYSCEBNL pour Associations' },
      parent: 'syscebnl',
      codeDigits: '6',
      countryCode: 'TG',
      // template_tg_syscebnl.py:28-30
      accountSource: {
        module: 'l10n_syscohada',
        templateCode: 'tg_syscebnl',
        model: 'account.account',
      },
      // template_tg_syscebnl.py:16-26
      company: {
        accountFiscalCountryId: 'base.tg',
        accountSaleTaxId: 'syscebnl_tva_sale_18',
        accountPurchaseTaxId: 'syscebnl_tva_purchase_good_18',
      },
    });
  });

  test('looks a chart up by code', () => {
    expect(tgChart('tg')).toBe(TG_CHART);
    expect(tgChart('tg_syscebnl')).toBe(TG_SYSCEBNL_CHART);
  });

  test('an unknown template code fails with a typed error', () => {
    const error = thrown(() => tgChart('not_a_chart'));
    expect(error).toBeInstanceOf(TgChartError);
    expect(error.code).toBe('unknown_chart_template');
    expect(error.message).toContain('not_a_chart');
    // Object.hasOwn, not a prototype lookup.
    expect(thrown(() => tgChart('toString')).code).toBe('unknown_chart_template');
  });

  test('each chart carries 2 tax groups, 11 taxes and 2 fiscal positions', () => {
    for (const chart of [TG_CHART, TG_SYSCEBNL_CHART]) {
      expect(chart.taxGroups).toHaveLength(2);
      expect(chart.taxes).toHaveLength(11);
      expect(chart.fiscalPositions).toHaveLength(2);
    }
  });

  test('every template reference resolves inside its own chart', () => {
    const checkClosure = (chart: TgChart): void => {
      const taxes = new Set(chart.taxes.map((tax) => tax.xmlid));
      const groups = new Set(chart.taxGroups.map((group) => group.xmlid));
      const positions = new Set(chart.fiscalPositions.map((position) => position.xmlid));
      expect(taxes.has(chart.company.accountSaleTaxId)).toBe(true);
      expect(taxes.has(chart.company.accountPurchaseTaxId)).toBe(true);
      for (const tax of chart.taxes) {
        if (tax.taxGroupXmlid !== null) expect(groups.has(tax.taxGroupXmlid)).toBe(true);
        for (const position of tax.fiscalPositionXmlids) {
          expect(positions.has(position)).toBe(true);
        }
        for (const original of tax.originalTaxXmlids) expect(taxes.has(original)).toBe(true);
      }
      expect(taxes.size).toBe(chart.taxes.length);
    };
    checkClosure(TG_CHART);
    checkClosure(TG_SYSCEBNL_CHART);
  });
});

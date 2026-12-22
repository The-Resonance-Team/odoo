import { describe, expect, test } from 'bun:test';

import {
  TG_CHART,
  TG_SYSCEBNL_CHART,
  TgChartError,
  tgAutoFiscalPosition,
  tgFiscalPositionTaxMap,
} from '@odoo/addon-l10n-tg';

const thrown = (run: () => unknown): TgChartError => {
  try {
    run();
  } catch (error) {
    return error as TgChartError;
  }
  throw new Error('expected the call to throw');
};

describe('tgFiscalPositionTaxMap (_compute_tax_map)', () => {
  test('the International position maps each export tax over its domestic tax', () => {
    const map = tgFiscalPositionTaxMap(TG_CHART, 'fiscal_position_template_2');
    expect(map).toEqual({
      tva_sale_18: ['tva_export_0'],
      tva_exempt_0: ['tva_export_exempt_0'],
      tva_purchase_assets_18: ['tva_import_0'],
      tva_purchase_good_18: ['tva_import_0'],
    });
    // Every replaced tax has exactly one destination here.
    for (const destinations of Object.values(map)) expect(destinations).toHaveLength(1);
  });

  test('the National position has no replacement taxes', () => {
    expect(tgFiscalPositionTaxMap(TG_CHART, 'fiscal_position_template_1')).toEqual({});
  });

  test('the syscebnl chart maps its own prefixed taxes', () => {
    expect(
      tgFiscalPositionTaxMap(TG_SYSCEBNL_CHART, 'syscebnl_fiscal_position_template_2'),
    ).toEqual({
      syscebnl_tva_sale_18: ['syscebnl_tva_export_0'],
      syscebnl_tva_exempt_0: ['syscebnl_tva_export_exempt_0'],
      syscebnl_tva_purchase_assets_18: ['syscebnl_tva_import_0'],
      syscebnl_tva_purchase_good_18: ['syscebnl_tva_import_0'],
    });
    expect(
      tgFiscalPositionTaxMap(TG_SYSCEBNL_CHART, 'syscebnl_fiscal_position_template_1'),
    ).toEqual({});
  });

  test('an unknown fiscal position fails with a typed error', () => {
    const error = thrown(() => tgFiscalPositionTaxMap(TG_CHART, 'nope'));
    expect(error).toBeInstanceOf(TgChartError);
    expect(error.code).toBe('unknown_fiscal_position_reference');
    expect(error.message).toContain('nope');
  });
});

describe('tgAutoFiscalPosition (country matching)', () => {
  test('a Togolese partner gets National, any other country gets International', () => {
    expect(tgAutoFiscalPosition(TG_CHART, 'TG')?.xmlid).toBe('fiscal_position_template_1');
    expect(tgAutoFiscalPosition(TG_CHART, 'TG')?.name).toBe('National');
    expect(tgAutoFiscalPosition(TG_CHART, 'FR')?.xmlid).toBe('fiscal_position_template_2');
    expect(tgAutoFiscalPosition(TG_CHART, 'BF')?.xmlid).toBe('fiscal_position_template_2');
  });

  test('no partner country means no fiscal position', () => {
    expect(tgAutoFiscalPosition(TG_CHART, null)).toBeNull();
    expect(tgAutoFiscalPosition(TG_CHART, '')).toBeNull();
  });

  test('the syscebnl chart has its own positions', () => {
    expect(tgAutoFiscalPosition(TG_SYSCEBNL_CHART, 'TG')?.xmlid).toBe(
      'syscebnl_fiscal_position_template_1',
    );
    expect(tgAutoFiscalPosition(TG_SYSCEBNL_CHART, 'FR')?.xmlid).toBe(
      'syscebnl_fiscal_position_template_2',
    );
  });

  test('both positions auto-apply and do not require a Tax ID', () => {
    for (const chart of [TG_CHART, TG_SYSCEBNL_CHART]) {
      for (const position of chart.fiscalPositions) {
        expect(position.autoApply).toBe(true);
        expect(position.vatRequired).toBe(false);
      }
    }
  });
});

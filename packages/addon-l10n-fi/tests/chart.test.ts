import { describe, expect, test } from 'bun:test';

import {
  fiAccountByCode,
  fiAccountByXmlid,
  fiFiscalPositionTaxes,
  fiReportLineByCode,
  fiReportMissingTags,
  fiReportTagNames,
  fiTaxAccountClosure,
  fiTaxByXmlid,
  fiTaxesByTag,
} from '@odoo/addon-l10n-fi';

describe('Finnish chart helpers', () => {
  test('looks accounts up by code and xmlid', () => {
    expect(fiAccountByCode('1501')?.xmlid).toBe('account_1501');
    expect(fiAccountByXmlid('account_1501')?.code).toBe('1501');
    expect(fiAccountByCode('9999')).toBeNull();
    expect(fiAccountByXmlid('nope')).toBeNull();
  });

  test('looks taxes up by xmlid', () => {
    expect(fiTaxByXmlid('tax_dom_sales_goods_25_5')?.amount).toBe('25.5');
    expect(fiTaxByXmlid('nope')).toBeNull();
  });

  test('selects the taxes behind a report tag', () => {
    expect(fiTaxesByTag('fi_320').map((t) => t.xmlid)).toEqual([
      'tax_dom_sales_goods_25_5',
      'tax_dom_sales_service_25_5',
    ]);
    expect(fiTaxesByTag('fi_vat_relief')).toEqual([]);
  });

  test('collects the account closure of the taxes', () => {
    expect(fiTaxAccountClosure()).toEqual(['account_1763', 'account_2930']);
  });

  test('selects the taxes of a fiscal position', () => {
    expect(fiFiscalPositionTaxes('finland')).toHaveLength(23);
    expect(fiFiscalPositionTaxes('eu_no_vat')).toHaveLength(23);
    expect(fiFiscalPositionTaxes('nope')).toEqual([]);
  });

  test('reads the report structure', () => {
    expect(fiReportTagNames()).toHaveLength(20);
    expect(fiReportMissingTags()).toEqual(['fi_vat_relief']);
    expect(fiReportLineByCode('sale_25_5')?.xmlid).toBe('tax_report_sales_25_5');
    expect(fiReportLineByCode('nope')).toBeNull();
  });
});

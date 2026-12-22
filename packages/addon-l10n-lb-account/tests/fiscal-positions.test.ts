import { describe, expect, test } from 'bun:test';

import {
  LbLocalizationError,
  lbAutoApplyFiscalPosition,
  lbFiscalPositionByXmlid,
  lbTaxesForFiscalPosition,
  lbTaxMapForFiscalPosition,
} from '@odoo/addon-l10n-lb-account';

describe('fiscal positions (account.fiscal.position-lb.csv)', () => {
  test('looks a position up by xmlid', () => {
    expect(lbFiscalPositionByXmlid('account_fiscal_position_lebanon')).toMatchObject({
      name: { en_US: 'Lebanon', ar_001: 'لبنان' },
      countryCode: 'LB',
      autoApply: true,
    });
    expect(lbFiscalPositionByXmlid('account_fiscal_position_missing')).toBeNull();
  });

  test('the Lebanon position carries the domestic taxes', () => {
    const xmlids = lbTaxesForFiscalPosition('account_fiscal_position_lebanon').map(
      (tax) => tax.xmlid,
    );
    expect(xmlids).toEqual([
      'lb_vat_11_goods_sale',
      'lb_vat_11_services_sale',
      'lb_vat_0_goods_sale_exempt',
      'lb_vat_0_services_sale_exempt',
      'lb_vat_11_purchases',
      'lb_vat_0_purchases_exempt',
    ]);
  });

  test('the Non-Lebanon tax map swaps 11% for 0% exports', () => {
    const map = lbTaxMapForFiscalPosition('account_fiscal_position_non_lebanon');
    expect([...map.entries()]).toEqual([
      ['lb_vat_11_goods_sale', ['lb_vat_0_goods_sale_ex']],
      ['lb_vat_11_services_sale', ['lb_vat_0_services_sale_ex']],
    ]);
  });

  test('the Lebanon position maps no tax (no original tax points at it)', () => {
    expect(lbTaxMapForFiscalPosition('account_fiscal_position_lebanon').size).toBe(0);
  });

  test('auto-apply picks Lebanon for LB and Non-Lebanon for other countries', () => {
    expect(lbAutoApplyFiscalPosition('LB')?.xmlid).toBe('account_fiscal_position_lebanon');
    expect(lbAutoApplyFiscalPosition('lb')?.xmlid).toBe('account_fiscal_position_lebanon');
    expect(lbAutoApplyFiscalPosition('DE')?.xmlid).toBe('account_fiscal_position_non_lebanon');
    expect(lbAutoApplyFiscalPosition(null)).toBeNull();
  });

  test('unknown positions throw a typed error', () => {
    expect(() => lbTaxesForFiscalPosition('account_fiscal_position_missing')).toThrow(
      LbLocalizationError,
    );
    expect(() => lbTaxMapForFiscalPosition('account_fiscal_position_missing')).toThrow(
      LbLocalizationError,
    );
  });
});

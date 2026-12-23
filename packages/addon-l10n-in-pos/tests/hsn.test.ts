import { describe, expect, test } from 'bun:test';

import {
  MISSING_HSN_PRODUCT_ACTION_XMLID,
  hsnCodeForLine,
  missingHsnBaseDomain,
  missingHsnDomains,
  missingHsnProductActionDomain,
  missingHsnProductLineDomain,
  missingHsnProductSearchDomain,
} from '@odoo/addon-l10n-in-pos';

describe('hsnCodeForLine (pos_order_line.py:13-18)', () => {
  test('only Indian lines get the product HSN', () => {
    expect(hsnCodeForLine('IN', '1111')).toBe('1111');
    expect(hsnCodeForLine('IN', null)).toBeNull();
    expect(hsnCodeForLine('VN', '1111')).toBeNull();
    expect(hsnCodeForLine(null, '1111')).toBeNull();
  });
});

describe('missing HSN domains (pos_session.py:10-28)', () => {
  test("the base domain is Odoo's five leaves", () => {
    expect(missingHsnBaseDomain(7)).toEqual([
      ['order_id.session_id', '=', 7],
      ['order_id.account_move', '=', false],
      ['l10n_in_hsn_code', '=', false],
      ['tax_ids', '!=', false],
      ['company_id.l10n_in_disable_b2c_hsn_reporting', '=', false],
    ]);
  });

  test('the two searches extend the base domain', () => {
    const domains = missingHsnDomains(7);
    expect(domains.withProductHsn).toEqual([
      ...missingHsnBaseDomain(7),
      ['product_id.l10n_in_hsn_code', '!=', false],
    ]);
    expect(domains.missingProductHsn).toEqual([
      ...missingHsnBaseDomain(7),
      ['product_id.l10n_in_hsn_code', '=', false],
    ]);
  });
});

describe('product HSN-missing search (product.py:15-54)', () => {
  test('the read-group domain', () => {
    expect(missingHsnProductLineDomain()).toEqual([
      ['order_id.session_id.state', '!=', 'closed'],
      ['order_id.account_move', '=', false],
      ['product_id.product_tmpl_id.l10n_in_hsn_code', '=', false],
      ['product_id.product_tmpl_id.taxes_id', '!=', false],
    ]);
  });

  test('the final domain includes or excludes the grouped products', () => {
    expect(
      missingHsnProductSearchDomain({ operator: '=', value: true, productIds: [3, 4] }),
    ).toEqual([['id', 'in', [3, 4]]]);
    expect(
      missingHsnProductSearchDomain({ operator: '=', value: false, productIds: [3, 4] }),
    ).toEqual([['id', 'not in', [3, 4]]]);
    expect(missingHsnProductSearchDomain({ operator: '!=', value: true, productIds: [3] })).toEqual(
      [['id', 'not in', [3]]],
    );
    expect(
      missingHsnProductSearchDomain({ operator: '!=', value: false, productIds: [3] }),
    ).toEqual([['id', 'in', [3]]]);
  });

  test('another operator is NotImplemented: null here', () => {
    for (const operator of ['like', 'in', 'ilike']) {
      expect(missingHsnProductSearchDomain({ operator, value: true, productIds: [3] })).toBeNull();
    }
  });

  test('the window action domain and xmlid', () => {
    expect(missingHsnProductActionDomain()).toEqual([['l10n_in_hsn_missing_in_pos', '=', true]]);
    expect(MISSING_HSN_PRODUCT_ACTION_XMLID).toBe('l10n_in_pos.action_missing_hsn_product');
  });
});

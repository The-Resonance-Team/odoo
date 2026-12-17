// Odoo 20 source: odoo-old/addons/sale_crm/models/sale_order.py:12-18.
import { describe, expect, test } from 'bun:test';

import { getSaleOrderConfirmContext } from '../index';

describe('getSaleOrderConfirmContext (sale_order.py:12-18)', () => {
  test('default_tag_ids is dropped and every other key kept in order', () => {
    expect(
      getSaleOrderConfirmContext({ default_tag_ids: [1], partner_id: 3, lang: 'en_US' }),
    ).toEqual({ partner_id: 3, lang: 'en_US' });
  });

  test('a context without default_tag_ids is unchanged', () => {
    expect(getSaleOrderConfirmContext({ partner_id: 3 })).toEqual({ partner_id: 3 });
  });
});

import { describe, expect, test } from 'bun:test';

import { inStoreDeliveryMethodsAction } from '@odoo/addon-website-sale-collect';

// res_config_settings.py:9-26.
describe('action_view_in_store_delivery_methods (res_config_settings.py:9-26)', () => {
  test('a single delivery method opens its form', () => {
    expect(inStoreDeliveryMethodsAction(1, 7)).toEqual({
      type: 'ir.actions.act_window',
      res_model: 'delivery.carrier',
      view_mode: 'form',
      res_id: 7,
    });
  });

  test('none or several open the filtered list', () => {
    const expected = {
      type: 'ir.actions.act_window',
      name: 'Delivery Methods',
      res_model: 'delivery.carrier',
      view_mode: 'list,form',
      context: '{"search_default_delivery_type": "in_store"}',
    };
    expect(inStoreDeliveryMethodsAction(0, 0)).toEqual(expected);
    expect(inStoreDeliveryMethodsAction(2, 7)).toEqual(expected);
  });
});

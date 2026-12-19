// Odoo 20 sources:
//   odoo-old/addons/delivery/models/ir_module_module.py
//   odoo-old/addons/delivery/models/ir_http.py
//   odoo-old/addons/delivery/models/product_category.py
import { describe, expect, test } from 'bun:test';

import {
  checkDeliveryCategoryUnlink,
  getTranslationFrontendModulesName,
  planActionViewDeliveryMethods,
} from '../index';

describe('ir.module.module action_view_delivery_methods (ir_module_module.py:10-22)', () => {
  test('a delivery_* module filters the carrier action on its provider type', () => {
    expect(planActionViewDeliveryMethods('delivery_dhl')).toEqual({
      context: { search_default_delivery_type: 'dhl' },
    });
  });

  test('another module returns False', () => {
    expect(planActionViewDeliveryMethods('sale')).toBeNull();
    expect(planActionViewDeliveryMethods('delivery')).toBeNull();
  });
});

describe('ir.http frontend translations (ir_http.py:9-12)', () => {
  test('delivery joins the module list', () => {
    expect(getTranslationFrontendModulesName(['web'])).toEqual(['web', 'delivery']);
  });
});

describe('product.category unlink guard (product_category.py:10-20)', () => {
  test('the delivery category cannot be deleted', () => {
    expect(() =>
      checkDeliveryCategoryUnlink({ deliveryCategoryId: 2n, categoryIds: [1n, 2n] }),
    ).toThrow(
      'You cannot delete this product category as it is used on the products linked to delivery methods.',
    );
  });

  test('other categories, or no delivery category ref, pass', () => {
    expect(() =>
      checkDeliveryCategoryUnlink({ deliveryCategoryId: 2n, categoryIds: [1n] }),
    ).not.toThrow();
    expect(() =>
      checkDeliveryCategoryUnlink({ deliveryCategoryId: null, categoryIds: [2n] }),
    ).not.toThrow();
  });
});

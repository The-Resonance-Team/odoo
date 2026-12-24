// Odoo 20 source: odoo-old/addons/website_sale_slides/models/
//   product_product.py:12-28, product_template.py:10-24, sale_order_line.py:9-11
// and sale_order.py:35-40. No Odoo unit test asserts these methods; the cases
// derive from the source (and from website_sale/sale for the super() results).
import { describe, expect, test } from 'bun:test';

import {
  SERVICE_TRACKING_COURSE,
  SERVICE_TRACKING_COURSE_LABEL,
  computeProductMultilineDescriptionSale,
  getProductTypesAllowZeroPrice,
  getServiceTrackingBlacklist,
  isAddToCartAllowed,
  isReorderAllowed,
  prepareServiceTrackingTooltip,
  verifyUpdatedQuantity,
} from '../index';

describe('isAddToCartAllowed (_is_add_to_cart_allowed, product_product.py:12-19)', () => {
  test('the product rules allow it', () => {
    expect(isAddToCartAllowed({ baseAllowed: true, hasPublishedCourse: false })).toBe(true);
  });

  test('a published course allows a product its rules would refuse', () => {
    expect(isAddToCartAllowed({ baseAllowed: false, hasPublishedCourse: true })).toBe(true);
  });

  test('neither allows it', () => {
    expect(isAddToCartAllowed({ baseAllowed: false, hasPublishedCourse: false })).toBe(false);
  });
});

describe('computeProductMultilineDescriptionSale (product_product.py:21-28)', () => {
  test('without payment channels the base description is kept', () => {
    expect(
      computeProductMultilineDescriptionSale({
        baseDescription: 'Course Product',
        channels: [{ name: 'Free course', enroll: 'public' }],
      }),
    ).toBe('Course Product');
  });

  test('one payment channel has no leading newline', () => {
    expect(
      computeProductMultilineDescriptionSale({
        baseDescription: 'ignored',
        channels: [{ name: 'Paid course', enroll: 'payment' }],
      }),
    ).toBe('Access to: Paid course');
  });

  test('several payment channels are newline-joined after a newline', () => {
    expect(
      computeProductMultilineDescriptionSale({
        baseDescription: 'ignored',
        channels: [
          { name: 'Course A', enroll: 'payment' },
          { name: 'Course B', enroll: 'invite' },
          { name: 'Course C', enroll: 'payment' },
        ],
      }),
    ).toBe('Access to: \nCourse A\nCourse C');
  });

  test('an empty channel list keeps the base description', () => {
    expect(computeProductMultilineDescriptionSale({ baseDescription: 'Base', channels: [] })).toBe(
      'Base',
    );
  });
});

describe('service_tracking course values (product_template.py:10-24)', () => {
  test('the selection entry', () => {
    expect(SERVICE_TRACKING_COURSE).toBe('course');
    expect(SERVICE_TRACKING_COURSE_LABEL).toBe('Course Access');
  });

  test('the course tooltip replaces the base one', () => {
    expect(
      prepareServiceTrackingTooltip({ serviceTracking: 'course', baseTooltip: 'Base tooltip' }),
    ).toBe('Grant access to the eLearning course linked to this product.');
  });

  test('another service tracking keeps the base tooltip', () => {
    expect(
      prepareServiceTrackingTooltip({ serviceTracking: 'task', baseTooltip: 'Base tooltip' }),
    ).toBe('Base tooltip');
    expect(prepareServiceTrackingTooltip({ serviceTracking: null, baseTooltip: '' })).toBe('');
  });

  test('the course type is allowed at zero price, after the base types', () => {
    expect(getProductTypesAllowZeroPrice(['subcontract'])).toEqual(['subcontract', 'course']);
    expect(getProductTypesAllowZeroPrice([])).toEqual(['course']);
  });

  test('the course type is blacklisted, after the base entries', () => {
    expect(getServiceTrackingBlacklist(['event'])).toEqual(['event', 'course']);
    expect(getServiceTrackingBlacklist([])).toEqual(['course']);
  });
});

describe('isReorderAllowed (_is_reorder_allowed, sale_order_line.py:9-11)', () => {
  test('a course is never reordered, even when the base allows it', () => {
    expect(isReorderAllowed({ serviceTracking: 'course', baseAllowed: true })).toBe(false);
  });

  test('another product keeps the base decision', () => {
    expect(isReorderAllowed({ serviceTracking: 'task', baseAllowed: true })).toBe(true);
    expect(isReorderAllowed({ serviceTracking: 'no', baseAllowed: false })).toBe(false);
    expect(isReorderAllowed({ serviceTracking: null, baseAllowed: true })).toBe(true);
  });
});

describe('verifyUpdatedQuantity (_verify_updated_quantity, sale_order.py:35-40)', () => {
  const baseResult = { quantity: 5, warning: '' };

  test('a course quantity above one is capped with a warning', () => {
    expect(verifyUpdatedQuantity({ serviceTracking: 'course', newQty: 2, baseResult })).toEqual({
      quantity: 1,
      warning: 'You can only add a course once in your cart.',
    });
  });

  test('a course quantity of one or less keeps the base result', () => {
    expect(verifyUpdatedQuantity({ serviceTracking: 'course', newQty: 1, baseResult })).toBe(
      baseResult,
    );
    expect(verifyUpdatedQuantity({ serviceTracking: 'course', newQty: 0.5, baseResult })).toBe(
      baseResult,
    );
  });

  test('another product keeps the base result', () => {
    expect(verifyUpdatedQuantity({ serviceTracking: 'task', newQty: 5, baseResult })).toBe(
      baseResult,
    );
    expect(verifyUpdatedQuantity({ serviceTracking: null, newQty: 2, baseResult })).toBe(
      baseResult,
    );
  });
});

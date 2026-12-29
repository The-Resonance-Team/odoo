// Odoo 20 source: odoo-old/addons/website_sale_slides/models/slide_channel.py:10-94.
// Odoo case: odoo-old/addons/website_sale_slides/tests/test_course_purchase_flow.py
// :79-126 (test_course_product_published_synch).
import { describe, expect, test } from 'bun:test';

import {
  COURSE_PRODUCT_DOMAIN,
  PAYMENT_ENROLL_DELETE_VALUES,
  PAYMENT_ENROLL_OPTION,
  buildCourseOfferJsonldVals,
  checkCourseChannelProduct,
  computeProductSaleRevenues,
  computeSaleReportActionDomain,
  getDefaultCourseProductId,
  mergeCourseDetailJsonldVals,
  planProductPublishSync,
} from '../index';

interface SimChannel {
  id: bigint;
  isPublished: boolean;
  productId: bigint | null;
}

interface SimProduct {
  id: bigint;
  isPublished: boolean;
}

/** The ORM writes of _synchronize_product_publish on a plain in-memory state. */
function synchronize(channels: SimChannel[], products: SimProduct[], selfIds: bigint[]) {
  const plan = planProductPublishSync({
    channels: channels.filter((channel) => selfIds.includes(channel.id)),
    products,
    publishedChannelProductIds: channels
      .filter((channel) => channel.isPublished && channel.productId !== null)
      .map((channel) => channel.productId!),
  });
  for (const id of plan.publishProductIds) {
    products.find((product) => product.id === id)!.isPublished = true;
  }
  for (const id of plan.unpublishProductIds) {
    products.find((product) => product.id === id)!.isPublished = false;
  }
  return plan;
}

describe('slide.channel selection and defaults (slide_channel.py:10-19)', () => {
  test('the payment enroll entry and its ondelete write', () => {
    expect(PAYMENT_ENROLL_OPTION).toEqual({ value: 'payment', label: 'On payment' });
    expect(PAYMENT_ENROLL_DELETE_VALUES).toEqual({ enroll: 'invite' });
  });

  test('the product domain only accepts course products', () => {
    expect(COURSE_PRODUCT_DOMAIN).toEqual([['service_tracking', '=', 'course']]);
  });

  test('only a single course product becomes the default', () => {
    expect(getDefaultCourseProductId([])).toBe(false);
    expect(getDefaultCourseProductId([7n])).toBe(7n);
    expect(getDefaultCourseProductId([7n, 8n])).toBe(false);
    expect(getDefaultCourseProductId([7n, 8n, 9n])).toBe(false);
  });
});

describe('computeProductSaleRevenues (_compute_product_sale_revenues, :30-41)', () => {
  const channels = [
    { id: 1n, productId: 10n },
    { id: 2n, productId: 10n },
    { id: 3n, productId: null },
  ];

  test('the done-state rows are summed per product and read by channel', () => {
    const revenues = computeProductSaleRevenues({
      channels,
      doneStates: ['sale'],
      reportRows: [
        { state: 'sale', productId: 10n, priceTotal: 100 },
        { state: 'draft', productId: 10n, priceTotal: 50 },
        { state: 'sale', productId: 10n, priceTotal: 20.5 },
        { state: 'sale', productId: null, priceTotal: 999 },
        { state: 'sale', productId: 11n, priceTotal: 7 },
      ],
    });
    expect([...revenues]).toEqual([
      [1n, 120.5],
      [2n, 120.5],
      [3n, 0],
    ]);
  });

  test('a channel whose product has no done sale reports zero', () => {
    const revenues = computeProductSaleRevenues({
      channels: [{ id: 1n, productId: 10n }],
      doneStates: ['sale'],
      reportRows: [],
    });
    expect(revenues.get(1n)).toBe(0);
  });

  test('several done states are all kept', () => {
    const revenues = computeProductSaleRevenues({
      channels: [{ id: 1n, productId: 10n }],
      doneStates: ['sale', 'done'],
      reportRows: [
        { state: 'sale', productId: 10n, priceTotal: 1 },
        { state: 'done', productId: 10n, priceTotal: 2 },
        { state: 'cancel', productId: 10n, priceTotal: 4 },
      ],
    });
    expect(revenues.get(1n)).toBe(3);
  });
});

describe('planProductPublishSync (_synchronize_product_publish, :55-72)', () => {
  test('an empty recordset does nothing', () => {
    expect(
      planProductPublishSync({ channels: [], products: [], publishedChannelProductIds: [] }),
    ).toEqual({ publishProductIds: [], unpublishProductIds: [] });
  });

  test('a published channel publishes its product once', () => {
    expect(
      planProductPublishSync({
        channels: [
          { id: 1n, isPublished: true, productId: 7n },
          { id: 2n, isPublished: true, productId: 7n },
          { id: 3n, isPublished: true, productId: 8n },
        ],
        products: [
          { id: 7n, isPublished: false },
          { id: 8n, isPublished: true },
        ],
        publishedChannelProductIds: [],
      }),
    ).toEqual({ publishProductIds: [7n], unpublishProductIds: [] });
  });

  test('an unpublished channel unpublishes a product no published channel uses', () => {
    expect(
      planProductPublishSync({
        channels: [{ id: 1n, isPublished: false, productId: 7n }],
        products: [{ id: 7n, isPublished: true }],
        publishedChannelProductIds: [],
      }),
    ).toEqual({ publishProductIds: [], unpublishProductIds: [7n] });
  });

  test('a published channel outside self keeps the product published', () => {
    expect(
      planProductPublishSync({
        channels: [{ id: 1n, isPublished: false, productId: 7n }],
        products: [{ id: 7n, isPublished: true }],
        publishedChannelProductIds: [7n],
      }),
    ).toEqual({ publishProductIds: [], unpublishProductIds: [] });
  });

  test('published and unpublished channels sharing a product: publish, never unpublish', () => {
    // The publish write happens first, and the read_group then sees the
    // now-published channel using the product.
    expect(
      planProductPublishSync({
        channels: [
          { id: 1n, isPublished: true, productId: 7n },
          { id: 2n, isPublished: false, productId: 7n },
        ],
        products: [{ id: 7n, isPublished: false }],
        publishedChannelProductIds: [7n],
      }),
    ).toEqual({ publishProductIds: [7n], unpublishProductIds: [] });
  });

  test('test_course_product_published_synch (:79-126)', () => {
    const product: SimProduct = { id: 7n, isPublished: true };
    const products = [product];
    const channels: SimChannel[] = [
      { id: 1n, isPublished: false, productId: 7n },
      { id: 2n, isPublished: true, productId: 7n },
    ];

    // course_1 is created unpublished: the product is untouched.
    expect(synchronize(channels, products, [1n])).toEqual({
      publishProductIds: [],
      unpublishProductIds: [],
    });
    expect(product.isPublished).toBe(true);

    // Publishing course_1 publishes the product.
    channels[0]!.isPublished = true;
    synchronize(channels, products, [1n]);
    expect(product.isPublished).toBe(true);

    // Unpublishing the product directly does not change course_1.
    product.isPublished = false;
    expect(channels[0]!.isPublished).toBe(true);

    // Unpublishing course_1 does not unpublish the product: course_2 uses it.
    channels[0]!.isPublished = false;
    expect(synchronize(channels, products, [1n])).toEqual({
      publishProductIds: [],
      unpublishProductIds: [],
    });
    expect(product.isPublished).toBe(false);

    // Publishing course_1 publishes the product again.
    channels[0]!.isPublished = true;
    synchronize(channels, products, [1n]);
    expect(product.isPublished).toBe(true);

    // With every course unpublished, the product is unpublished.
    channels[0]!.isPublished = false;
    channels[1]!.isPublished = false;
    expect(synchronize(channels, products, [1n, 2n])).toEqual({
      publishProductIds: [],
      unpublishProductIds: [7n],
    });
    expect(product.isPublished).toBe(false);
  });
});

describe('action_view_sales domain (:74-77)', () => {
  test('the action domain filters on the channel products', () => {
    expect(computeSaleReportActionDomain([3n, 4n])).toEqual([['product_id', 'in', [3n, 4n]]]);
    expect(computeSaleReportActionDomain([])).toEqual([['product_id', 'in', []]]);
  });
});

describe('course JSON-LD offer (:79-94)', () => {
  test('no product gives no offer', () => {
    expect(buildCourseOfferJsonldVals({ product: null, productInfo: { price: 10 } })).toBeNull();
  });

  test('the variant price and the product currency', () => {
    expect(
      buildCourseOfferJsonldVals({ product: { currencyName: 'USD' }, productInfo: { price: 150 } }),
    ).toEqual({ '@type': 'Offer', price: 150, priceCurrency: 'USD' });
  });

  test('a missing price is zero', () => {
    expect(
      buildCourseOfferJsonldVals({ product: { currencyName: 'EUR' }, productInfo: {} }),
    ).toEqual({ '@type': 'Offer', price: 0, priceCurrency: 'EUR' });
  });

  test('a null offer leaves the base values untouched, a real one is added', () => {
    const baseVals = { '@type': 'Course', name: 'Course' };
    expect(mergeCourseDetailJsonldVals({ baseVals, offer: null })).toBe(baseVals);
    expect(
      mergeCourseDetailJsonldVals({
        baseVals,
        offer: { '@type': 'Offer', price: 1, priceCurrency: 'USD' },
      }),
    ).toEqual({ ...baseVals, offers: { '@type': 'Offer', price: 1, priceCurrency: 'USD' } });
  });
});

describe('checkCourseChannelProduct (_product_id_check, :25-28)', () => {
  test('a payment channel needs a product', () => {
    expect(checkCourseChannelProduct({ enroll: 'payment', productId: null })).toEqual({
      constraint: 'slide_channel._product_id_check',
      message: 'Product is required for on payment channels.',
    });
  });

  test('a product or another policy passes', () => {
    expect(checkCourseChannelProduct({ enroll: 'payment', productId: 0n })).toBeNull();
    expect(checkCourseChannelProduct({ enroll: 'invite', productId: null })).toBeNull();
    expect(checkCourseChannelProduct({ enroll: null, productId: null })).toBeNull();
  });
});

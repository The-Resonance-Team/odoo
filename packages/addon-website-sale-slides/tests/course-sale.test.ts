// Odoo 20 source: odoo-old/addons/website_sale_slides/
//   models/sale_order.py:9-33, controllers/sale.py:10-21, controllers/slides.py:12-31.
// Odoo case: tests/test_course_purchase_flow.py:28-77 (test_course_purchase_flow).
import { describe, expect, test } from 'bun:test';

import {
  buildCourseProductOptions,
  computeChannelProductInfo,
  planCourseChannelMemberships,
  prepareCourseMemberships,
} from '../index';

import type { CurrencyFormat, LanguageFormat } from '../index';

const EN_US: LanguageFormat = { decimalPoint: '.', thousandsSeparator: ',', grouping: [3, 3, 0] };
const USD: CurrencyFormat = { decimalPlaces: 2, rounding: 0.01, position: 'before', symbol: '$' };

describe('planCourseChannelMemberships (_action_confirm, sale_order.py:9-33)', () => {
  const orders = [
    { id: 100n, partnerId: 500n },
    { id: 101n, partnerId: 501n },
  ];
  const channels = [
    { id: 1n, productId: 10n, enroll: 'payment' },
    { id: 2n, productId: 10n, enroll: 'payment' },
    { id: 3n, productId: 10n, enroll: 'invite' },
    { id: 4n, productId: 11n, enroll: 'payment' },
  ];

  test('test_course_purchase_flow: both channels of a purchased course get the customer', () => {
    expect(
      planCourseChannelMemberships({
        orders: [orders[0]!],
        orderLines: [{ orderId: 100n, productId: 10n }],
        channels,
      }),
    ).toEqual([{ orderId: 100n, partnerId: 500n, channelIds: [1n, 2n] }]);
  });

  test('each order adds its own partner', () => {
    expect(
      planCourseChannelMemberships({
        orders,
        orderLines: [
          { orderId: 100n, productId: 10n },
          { orderId: 101n, productId: 10n },
        ],
        channels,
      }),
    ).toEqual([
      { orderId: 100n, partnerId: 500n, channelIds: [1n, 2n] },
      { orderId: 101n, partnerId: 501n, channelIds: [1n, 2n] },
    ]);
  });

  test('only payment channels are added', () => {
    const plan = planCourseChannelMemberships({
      orders: [orders[0]!],
      orderLines: [{ orderId: 100n, productId: 10n }],
      channels,
    });
    expect(plan[0]!.channelIds).not.toContain(3n);
  });

  test('a product without a channel adds nothing', () => {
    expect(
      planCourseChannelMemberships({
        orders: [orders[0]!],
        orderLines: [{ orderId: 100n, productId: 99n }],
        channels,
      }),
    ).toEqual([{ orderId: 100n, partnerId: 500n, channelIds: [] }]);
  });

  test('an order without lines still has an entry', () => {
    expect(
      planCourseChannelMemberships({ orders: [orders[0]!], orderLines: [], channels }),
    ).toEqual([{ orderId: 100n, partnerId: 500n, channelIds: [] }]);
  });

  test('the union keeps first occurrence order across lines and never repeats', () => {
    expect(
      planCourseChannelMemberships({
        orders: [orders[0]!],
        orderLines: [
          { orderId: 100n, productId: 11n },
          { orderId: 100n, productId: 10n },
          { orderId: 100n, productId: 10n },
        ],
        channels: [
          { id: 2n, productId: 10n, enroll: 'payment' },
          { id: 4n, productId: 11n, enroll: 'payment' },
          { id: 1n, productId: 10n, enroll: 'payment' },
        ],
      }),
    ).toEqual([{ orderId: 100n, partnerId: 500n, channelIds: [4n, 2n, 1n] }]);
  });
});

describe('prepareCourseMemberships (_prepare_shop_payment_confirmation_values, sale.py:10-21)', () => {
  test('without a course on any order line the key is absent', () => {
    expect(
      prepareCourseMemberships({
        orderLines: [{ productChannelIds: [] }],
        partnerId: 500n,
        channelPartners: [],
      }),
    ).toEqual({});
  });

  test('with a course the key is present even when no membership is found', () => {
    const values = prepareCourseMemberships({
      orderLines: [{ productChannelIds: [1n] }],
      partnerId: 500n,
      channelPartners: [],
    });
    expect(values.courseMemberships).toBeInstanceOf(Map);
    expect(values.courseMemberships!.size).toBe(0);
  });

  test('the channel ids are the union over the order lines', () => {
    const values = prepareCourseMemberships({
      orderLines: [{ productChannelIds: [1n, 2n] }, { productChannelIds: [2n, 3n] }],
      partnerId: 500n,
      channelPartners: [],
    });
    expect(values.courseMemberships).toBeInstanceOf(Map);
  });

  test('only the order partner memberships of those channels are kept', () => {
    const membership = (channelId: bigint, partnerId: bigint, tag: string) => ({
      channelId,
      partnerId,
      tag,
    });
    const values = prepareCourseMemberships({
      orderLines: [{ productChannelIds: [1n, 2n] }],
      partnerId: 500n,
      channelPartners: [
        membership(1n, 500n, 'first'),
        membership(1n, 500n, 'last'),
        membership(2n, 501n, 'other partner'),
        membership(3n, 500n, 'other channel'),
      ],
    });
    expect([...values.courseMemberships!]).toEqual([[1n, membership(1n, 500n, 'last')]]);
  });
});

describe('computeChannelProductInfo (_prepare_additional_channel_values, slides.py:21-31)', () => {
  test('another enroll policy does not set the key', () => {
    expect(
      computeChannelProductInfo({ enroll: 'invite', productId: null, productInfo: { price: 1 } }),
    ).toBeUndefined();
    expect(
      computeChannelProductInfo({ enroll: null, productId: 7n, productInfo: { price: 1 } }),
    ).toBeUndefined();
  });

  test('a payment channel without a product sets Odoo False', () => {
    expect(
      computeChannelProductInfo({ enroll: 'payment', productId: null, productInfo: { price: 1 } }),
    ).toBeNull();
  });

  test('a payment channel with a product passes the variant info', () => {
    expect(
      computeChannelProductInfo({
        enroll: 'payment',
        productId: 7n,
        productInfo: { price: 150, currency: 'USD' },
      }),
    ).toEqual({ price: 150, currency: 'USD' });
  });
});

describe('buildCourseProductOptions (get_course_products, slides.py:12-19)', () => {
  test('each course product is its id and name with the formatted price', () => {
    expect(
      buildCourseProductOptions({
        products: [
          { id: 7n, name: 'Course Product', listPrice: 150, currency: USD },
          { id: 8n, name: 'Free Course', listPrice: 0, currency: USD },
        ],
        language: EN_US,
      }),
    ).toEqual([
      { id: 7n, name: 'Course Product ($\u00a0150.00)' },
      { id: 8n, name: 'Free Course ($\u00a00.00)' },
    ]);
  });

  test('no course product gives an empty list', () => {
    expect(buildCourseProductOptions({ products: [], language: EN_US })).toEqual([]);
  });
});

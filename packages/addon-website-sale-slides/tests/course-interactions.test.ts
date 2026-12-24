// Odoo 20 source: odoo-old/addons/website_sale_slides/static/src/interactions/
//   slides_course_fullscreen.js:5-15, slides_course_join.js:12-30,
//   slides_course_quiz_edit.js:6-18.
// No Odoo unit test asserts these interactions; the cases derive from the source.
import { describe, expect, test } from 'bun:test';

import { extractChannelData, planChannelServiceData, planJoinClick } from '../index';

describe('extractChannelData (slides_course_fullscreen.js:5-15)', () => {
  test('the sale values come from the dataset', () => {
    expect(
      extractChannelData({
        dataset: {
          productId: '42',
          currencyName: 'USD',
          currencySymbol: '$',
          price: '150.5',
          hasDiscountedPrice: '1',
        },
        baseData: { channelId: 7, enroll: 'payment' },
      }),
    ).toEqual({
      productId: 42,
      currencyName: 'USD',
      currencySymbol: '$',
      price: 150.5,
      hasDiscountedPrice: true,
      channelId: 7,
      enroll: 'payment',
    });
  });

  test('missing attributes keep Number/undefined/boolean semantics', () => {
    expect(extractChannelData({ dataset: {}, baseData: {} })).toEqual({
      productId: Number.NaN,
      currencyName: undefined,
      currencySymbol: undefined,
      price: Number.NaN,
      hasDiscountedPrice: false,
    });
  });

  test('an empty hasDiscountedPrice is false, any other string true', () => {
    expect(
      extractChannelData({ dataset: { hasDiscountedPrice: '' }, baseData: {} }).hasDiscountedPrice,
    ).toBe(false);
    expect(
      extractChannelData({ dataset: { hasDiscountedPrice: '0' }, baseData: {} }).hasDiscountedPrice,
    ).toBe(true);
  });

  test('the base data is spread last and wins on a shared key', () => {
    expect(
      extractChannelData({ dataset: { productId: '1' }, baseData: { productId: 99 } }).productId,
    ).toBe(99);
  });
});

describe('planJoinClick (slides_course_join.js:12-30)', () => {
  const channel = { enroll: 'payment', productId: 42 };

  test('a payment course and a logged-in user buy now', () => {
    expect(planJoinClick({ channel, isPublic: false })).toEqual({
      type: 'addToCart',
      productTemplateId: false,
      productId: 42,
      isBuyNow: true,
    });
  });

  test('a public user joins normally', () => {
    expect(planJoinClick({ channel, isPublic: true })).toEqual({ type: 'join' });
  });

  test('another enroll policy joins normally', () => {
    expect(
      planJoinClick({ channel: { enroll: 'invite', productId: 42 }, isPublic: false }),
    ).toEqual({ type: 'join' });
    expect(planJoinClick({ channel: { enroll: null, productId: 42 }, isPublic: false })).toEqual({
      type: 'join',
    });
  });
});

describe('planChannelServiceData (slides_course_quiz_edit.js:6-18)', () => {
  test('a channel id sets the channel sale values', () => {
    expect(
      planChannelServiceData({
        channelId: '7',
        productId: '42',
        currencyName: 'USD',
        currencySymbol: '$',
        price: '150',
        hasDiscountedPrice: '0',
      }),
    ).toEqual({
      productId: 42,
      currencyName: 'USD',
      currencySymbol: '$',
      price: 150,
      hasDiscountedPrice: true,
    });
  });

  test('without a channel id nothing is set', () => {
    expect(planChannelServiceData({ productId: '42' })).toBeNull();
    expect(planChannelServiceData({ channelId: '', productId: '42' })).toBeNull();
  });
});

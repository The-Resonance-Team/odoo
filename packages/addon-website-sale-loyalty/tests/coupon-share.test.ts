import { describe, expect, test } from 'bun:test';

import {
  buildShareLink,
  computeSharePromoCode,
  COUPON_SHARE_PROGRAM_ERROR,
  COUPON_SHARE_TARGET_ERROR,
  COUPON_SHARE_WEBSITE_ERROR,
  getCouponShareProgramError,
  getCouponShareWebsiteError,
  getDefaultShareWebsiteId,
  urlEncode,
  validateShareTarget,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_sale_loyalty/wizard/coupon_share.py.

describe('getDefaultShareWebsiteId (coupon_share.py:13-21)', () => {
  test("the program's website wins", () => {
    expect(getDefaultShareWebsiteId(3, [1, 2])).toBe(3);
  });

  test('the only website is the default when there is exactly one', () => {
    expect(getDefaultShareWebsiteId(null, [7])).toBe(7);
    expect(getDefaultShareWebsiteId(null, [])).toBeNull();
    expect(getDefaultShareWebsiteId(null, [1, 2])).toBeNull();
  });
});

describe('the share validations (coupon_share.py:48-64)', () => {
  test('a coupon program requires a coupon', () => {
    expect(getCouponShareProgramError(null, 'coupons')).toBe(COUPON_SHARE_PROGRAM_ERROR);
    expect(getCouponShareProgramError(4, 'coupons')).toBeNull();
    expect(getCouponShareProgramError(null, 'promotion')).toBeNull();
  });

  test('the shared website must be the program website', () => {
    expect(getCouponShareWebsiteError(3, 4)).toBe(COUPON_SHARE_WEBSITE_ERROR);
    expect(getCouponShareWebsiteError(3, 3)).toBeNull();
    expect(getCouponShareWebsiteError(null, 4)).toBeNull();
  });

  test('exactly one of a coupon or a program is required', () => {
    expect(validateShareTarget(1, 2)).toBe(COUPON_SHARE_TARGET_ERROR);
    expect(validateShareTarget(null, null)).toBe(COUPON_SHARE_TARGET_ERROR);
    expect(validateShareTarget(1, null)).toBeNull();
    expect(validateShareTarget(null, 2)).toBeNull();
  });
});

describe('computeSharePromoCode (coupon_share.py:66-72)', () => {
  test("the coupon's code wins, then the first rule code", () => {
    expect(computeSharePromoCode('CPN', ['R1'])).toBe('CPN');
    expect(computeSharePromoCode(null, [null, 'R1'])).toBe('R1');
    expect(computeSharePromoCode(null, [])).toBeNull();
  });
});

describe('urlEncode and buildShareLink (coupon_share.py:74-88)', () => {
  test('query values use quote_plus escaping', () => {
    expect(urlEncode({ r: '/shop' })).toBe('r=%2Fshop');
    expect(urlEncode({ r: '/shop?a=1&b=2' })).toBe('r=%2Fshop%3Fa%3D1%26b%3D2');
    expect(urlEncode({ r: 'a b' })).toBe('r=a+b');
    expect(urlEncode({ r: "it's" })).toBe('r=it%27s');
    expect(urlEncode({ 'a~b': 'x' })).toBe('a~b=x');
  });

  test('the share link points at the coupon route with the redirect query', () => {
    expect(
      buildShareLink({ baseUrl: 'https://shop.example', promoCode: 'ABC', redirect: '/shop' }),
    ).toBe('https://shop.example/coupon/ABC?r=%2Fshop');
  });

  test('a resolved short link replaces the target url', () => {
    expect(
      buildShareLink({
        baseUrl: 'https://shop.example',
        promoCode: 'ABC',
        redirect: '/shop',
        shortUrl: 'https://short.example/x',
      }),
    ).toBe('https://short.example/x');
  });
});

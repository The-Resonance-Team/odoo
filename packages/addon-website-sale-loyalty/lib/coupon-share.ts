/**
 * The coupon share wizard: link defaults, validations and the share link.
 */

export const COUPON_SHARE_PROGRAM_ERROR = 'A coupon is needed for coupon programs.';
export const COUPON_SHARE_WEBSITE_ERROR =
  'The shared website should correspond to the website of the program.';
export const COUPON_SHARE_TARGET_ERROR = 'Provide either a coupon or a program.';

/**
 * The program's website if any, else the only website when there is exactly
 * one, else none (the required field stays empty).
 *
 * Odoo: `website_sale_loyalty/wizard/coupon_share.py:13-21`
 * (`CouponShare._get_default_website_id`).
 */
export function getDefaultShareWebsiteId(
  programWebsiteId: number | null,
  websiteIds: readonly number[],
): number | null {
  if (programWebsiteId) {
    return programWebsiteId;
  }
  return websiteIds.length === 1 ? websiteIds[0] : null;
}

/**
 * A coupon is required for coupon programs.
 *
 * Odoo: `website_sale_loyalty/wizard/coupon_share.py:48-53`
 * (`CouponShare._check_program`).
 */
export function getCouponShareProgramError(
  couponId: number | null,
  programType: string,
): string | null {
  if (!couponId && programType === 'coupons') {
    return COUPON_SHARE_PROGRAM_ERROR;
  }
  return null;
}

/**
 * The shared website must be the program's website when the program has one.
 *
 * Odoo: `website_sale_loyalty/wizard/coupon_share.py:55-64`
 * (`CouponShare._check_website`).
 */
export function getCouponShareWebsiteError(
  programWebsiteId: number | null,
  websiteId: number | null,
): string | null {
  if (programWebsiteId && programWebsiteId !== websiteId) {
    return COUPON_SHARE_WEBSITE_ERROR;
  }
  return null;
}

/**
 * The coupon's code, else the first code among the program's rules.
 *
 * Odoo: `website_sale_loyalty/wizard/coupon_share.py:66-72`
 * (`CouponShare._compute_promo_code`).
 */
export function computeSharePromoCode(
  couponCode: string | null,
  ruleCodes: readonly (string | null)[],
): string | null {
  return couponCode || ruleCodes.find((code): code is string => Boolean(code)) || null;
}

/**
 * Exactly one of a coupon or a program must be given to open the share
 * wizard.
 *
 * Odoo: `website_sale_loyalty/wizard/coupon_share.py:102-122`
 * (`CouponShare.create_share_action`).
 */
export function validateShareTarget(
  couponId: number | null,
  programId: number | null,
): string | null {
  return Boolean(couponId) === Boolean(programId) ? COUPON_SHARE_TARGET_ERROR : null;
}

/** `urllib.parse.quote_plus`: lowercase hex escapes, space as `+`, `~` kept. */
function quotePlus(value: string): string {
  return encodeURIComponent(value)
    .replace(/[!'()*]/g, (char) => '%' + char.charCodeAt(0).toString(16).toUpperCase())
    .replace(/%20/g, '+');
}

/**
 * Query string encoding of a flat parameter map, in insertion order.
 *
 * Odoo: `werkzeug.urls.url_encode`, used by the share link compute.
 */
export function urlEncode(params: Readonly<Record<string, string>>): string {
  return Object.entries(params)
    .map(([key, value]) => key + '=' + quotePlus(value))
    .join('&');
}

/**
 * The share target URL, or its short link when one was resolved.
 *
 * The short link comes from a `link.tracker` lookup or creation, which is an
 * ORM write and stays outside this function.
 *
 * Odoo: `website_sale_loyalty/wizard/coupon_share.py:74-88`
 * (`CouponShare._compute_share_link`).
 */
export function buildShareLink(input: {
  baseUrl: string;
  promoCode: string;
  redirect: string;
  shortUrl?: string | null;
}): string {
  const targetUrl =
    input.baseUrl + '/coupon/' + input.promoCode + '?' + urlEncode({ r: input.redirect });
  return input.shortUrl || targetUrl;
}

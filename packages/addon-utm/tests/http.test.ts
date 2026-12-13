// Port of the UTM cookie dispatch decision (ir_http.py:10-21). Odoo's
// test_routes.py does not exercise UTM cookies, so the cases derive from the
// source.
import { describe, expect, test } from 'bun:test';

import { planUtmCookies, UTM_COOKIE_MAX_AGE } from '../index';

describe('_set_utm (ir_http.py:14-21)', () => {
  test('max_age is 31 days in seconds', () => {
    expect(UTM_COOKIE_MAX_AGE).toBe(31 * 24 * 3600);
  });

  test('only present parameters whose cookie differs are set', () => {
    expect(
      planUtmCookies(
        { utm_campaign: 'Spring', utm_source: 'Search' },
        { odoo_utm_campaign: 'Spring' },
        'example.com',
      ),
    ).toEqual([
      { cookieName: 'odoo_utm_source', value: 'Search', maxAge: 2678400, domain: 'example.com' },
    ]);
  });

  test('all four tracking parameters plan their cookies when absent', () => {
    const plan = planUtmCookies(
      {
        utm_campaign: 'Spring',
        utm_source: 'Search',
        utm_medium: 'Email',
        utm_reference: 'res.partner,3',
      },
      {},
      'shop.example.com',
    );
    expect(plan.map((entry) => entry.cookieName)).toEqual([
      'odoo_utm_campaign',
      'odoo_utm_source',
      'odoo_utm_medium',
      'odoo_utm_reference',
    ]);
    expect(plan.every((entry) => entry.domain === 'shop.example.com')).toBe(true);
  });

  test('unchanged cookies and unknown parameters are skipped', () => {
    expect(
      planUtmCookies(
        { utm_campaign: 'Spring', other: 'value' },
        { odoo_utm_campaign: 'Spring' },
        'example.com',
      ),
    ).toEqual([]);
  });
});

import { describe, expect, test } from 'bun:test';

import { installedProvidersWebsiteDomain, websiteIdDomain } from '../index';

// Odoo 20 source:
// addons/website_payment/models/res_config_settings.py:16-22.

describe('websiteIdDomain (res_config_settings.py:21)', () => {
  test('a website id is matched or unset', () => {
    expect(websiteIdDomain(7)).toEqual(['|', ['website_id', '=', false], ['website_id', '=', 7]]);
  });

  test('an empty website recordset is False', () => {
    expect(websiteIdDomain(null)).toEqual([
      '|',
      ['website_id', '=', false],
      ['website_id', '=', false],
    ]);
  });
});

describe('installedProvidersWebsiteDomain (res_config_settings.py:16-22)', () => {
  test('the super domain and the website clause are ANDed', () => {
    // payment/wizards/res_config_settings.py:30-39 super domain.
    expect(
      installedProvidersWebsiteDomain(
        ['&', ['module_state', '=', 'installed'], ['company_id', 'in', [1, 2]]],
        7,
      ),
    ).toEqual([
      '&',
      '&',
      ['module_state', '=', 'installed'],
      ['company_id', 'in', [1, 2]],
      '|',
      ['website_id', '=', false],
      ['website_id', '=', 7],
    ]);
  });

  test('an empty super domain leaves only the website clause', () => {
    expect(installedProvidersWebsiteDomain([], 7)).toEqual([
      '|',
      ['website_id', '=', false],
      ['website_id', '=', 7],
    ]);
  });
});

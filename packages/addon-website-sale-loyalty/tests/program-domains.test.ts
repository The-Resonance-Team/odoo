import { describe, expect, test } from 'bun:test';

import {
  areNominativeProgramsAllowed,
  getProgramTimezone,
  getWebsiteProgramDomain,
  getWebsiteTriggerDomain,
  type Domain,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_sale_loyalty/models/sale_order.py.

describe('getWebsiteProgramDomain (sale_order.py:21-30)', () => {
  const base: Domain = [
    ['active', '=', true],
    ['sale_ok', '=', true],
  ];

  test('without a website the base domain is kept', () => {
    expect(getWebsiteProgramDomain(base, null)).toEqual(base);
  });

  test('the sale_ok leaf becomes ecommerce_ok and the website is restricted', () => {
    expect(getWebsiteProgramDomain(base, 3)).toEqual([
      '&',
      ['active', '=', true],
      ['ecommerce_ok', '=', true],
      ['website_id', 'in', [3, false]],
    ]);
  });

  test('a base domain without a sale_ok leaf is unchanged', () => {
    expect(getWebsiteProgramDomain([['active', '=', true]], 3)).toEqual([['active', '=', true]]);
  });

  test('a base conjunction is flattened into one conjunction', () => {
    expect(
      getWebsiteProgramDomain(['&', ['active', '=', true], ['sale_ok', '=', true]], 3),
    ).toEqual([
      '&',
      ['active', '=', true],
      ['ecommerce_ok', '=', true],
      ['website_id', 'in', [3, false]],
    ]);
  });
});

describe('getWebsiteTriggerDomain (sale_order.py:32-44)', () => {
  test('the program sale_ok leaf is replaced and the program website restricted', () => {
    expect(
      getWebsiteTriggerDomain(
        [
          ['active', '=', true],
          ['program_id.sale_ok', '=', true],
        ],
        7,
      ),
    ).toEqual([
      '&',
      ['active', '=', true],
      ['program_id.ecommerce_ok', '=', true],
      ['program_id.website_id', 'in', [7, false]],
    ]);
  });

  test('without a website the base domain is kept', () => {
    const base: Domain = [['program_id.sale_ok', '=', true]];
    expect(getWebsiteTriggerDomain(base, null)).toEqual(base);
  });
});

describe('getProgramTimezone (sale_order.py:46-48)', () => {
  test('the website salesperson timezone wins', () => {
    expect(getProgramTimezone('Europe/Brussels', 'UTC')).toBe('Europe/Brussels');
  });

  test('an empty timezone falls back', () => {
    expect(getProgramTimezone(null, 'UTC')).toBe('UTC');
    expect(getProgramTimezone('', 'America/New_York')).toBe('America/New_York');
  });
});

describe('areNominativeProgramsAllowed (sale_order.py:230-235)', () => {
  test('without a website the base decision is kept', () => {
    expect(
      areNominativeProgramsAllowed({ hasWebsite: false, isPublicUser: true, baseAllowed: true }),
    ).toBe(true);
  });

  test('a public website user may not use nominative programs', () => {
    expect(
      areNominativeProgramsAllowed({ hasWebsite: true, isPublicUser: true, baseAllowed: true }),
    ).toBe(false);
  });

  test('a signed-in website user keeps the base decision', () => {
    expect(
      areNominativeProgramsAllowed({ hasWebsite: true, isPublicUser: false, baseAllowed: true }),
    ).toBe(true);
    expect(
      areNominativeProgramsAllowed({ hasWebsite: true, isPublicUser: false, baseAllowed: false }),
    ).toBe(false);
  });
});

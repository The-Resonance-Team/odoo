import { describe, expect, test } from 'bun:test';

import {
  POS_PARTNER_AUTOCOMPLETE_ASSET_PATCHES,
  POS_PARTNER_AUTOCOMPLETE_DEPENDS,
  POS_PARTNER_AUTOCOMPLETE_MODULE,
  isAutoInstallable,
} from '@odoo/addon-pos-partner-autocomplete';

describe('POS_PARTNER_AUTOCOMPLETE_MODULE (pos_partner_autocomplete/__manifest__.py)', () => {
  test('pins the manifest fields that drive installation and wiring', () => {
    expect(POS_PARTNER_AUTOCOMPLETE_MODULE).toEqual({
      name: 'POS Partner Autocomplete',
      category: 'Sales/Point of Sale',
      summary: 'Link module between Partner Autocomplete and Point of Sale',
      depends: ['partner_autocomplete', 'point_of_sale'],
      autoInstall: true,
      author: 'Odoo S.A.',
      license: 'LGPL-3',
    });
  });

  test('depends on partner_autocomplete and point_of_sale in manifest order', () => {
    expect(POS_PARTNER_AUTOCOMPLETE_DEPENDS).toEqual([
      'partner_autocomplete',
      'point_of_sale',
    ]);
    expect(POS_PARTNER_AUTOCOMPLETE_MODULE.depends).toBe(
      POS_PARTNER_AUTOCOMPLETE_DEPENDS,
    );
  });

  test('does not depend on itself', () => {
    expect(POS_PARTNER_AUTOCOMPLETE_DEPENDS).not.toContain(
      'pos_partner_autocomplete',
    );
  });
});

describe('POS_PARTNER_AUTOCOMPLETE_ASSET_PATCHES (__manifest__.py assets)', () => {
  test('injects partner autocomplete frontend into the POS asset bundle', () => {
    expect(POS_PARTNER_AUTOCOMPLETE_ASSET_PATCHES).toEqual([
      {
        bundle: 'point_of_sale._assets_pos',
        glob: 'partner_autocomplete/static/src/**/*',
      },
    ]);
  });
});

describe('isAutoInstallable (auto_install: True)', () => {
  test('auto-installs only when every dependency is installed', () => {
    expect(
      isAutoInstallable(new Set(['partner_autocomplete', 'point_of_sale'])),
    ).toBe(true);
    expect(
      isAutoInstallable(
        new Set(['partner_autocomplete', 'point_of_sale', 'sale']),
      ),
    ).toBe(true);
  });

  test('does not auto-install when a dependency is missing', () => {
    expect(isAutoInstallable(new Set(['partner_autocomplete']))).toBe(false);
    expect(isAutoInstallable(new Set(['point_of_sale']))).toBe(false);
    expect(isAutoInstallable(new Set())).toBe(false);
  });

  test('accepts an array of installed module names', () => {
    expect(isAutoInstallable(['partner_autocomplete', 'point_of_sale'])).toBe(
      true,
    );
    expect(isAutoInstallable(['partner_autocomplete'])).toBe(false);
  });

  test('is case-sensitive like Odoo module names', () => {
    expect(isAutoInstallable(['Partner_Autocomplete', 'point_of_sale'])).toBe(
      false,
    );
  });
});

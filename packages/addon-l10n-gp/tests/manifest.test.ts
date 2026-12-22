import { describe, expect, test } from 'bun:test';

import { GP_MODULE_MANIFEST } from '@odoo/addon-l10n-gp';

describe('l10n_gp manifest (l10n_gp/__manifest__.py:1-16)', () => {
  test('is a Guadeloupe marker for the French chart', () => {
    expect(GP_MODULE_MANIFEST).toEqual({
      name: 'Guadeloupe - Accounting',
      countryCodes: ['GP'],
      depends: ['l10n_fr_account', 'account'],
      autoInstall: ['account'],
      category: 'Accounting/Localizations/Account Charts',
      license: 'LGPL-3',
    });
  });

  test('declares Guadeloupe as its only country', () => {
    expect(GP_MODULE_MANIFEST.countryCodes).toEqual(['GP']);
  });
});

import { describe, expect, test } from 'bun:test';

import { MQ_MODULE_MANIFEST } from '@odoo/addon-l10n-mq';

describe('l10n_mq manifest (l10n_mq/__manifest__.py:1-16)', () => {
  test('is a Martinique marker for the French chart', () => {
    expect(MQ_MODULE_MANIFEST).toEqual({
      name: 'Martinique - Accounting',
      countryCodes: ['MQ'],
      depends: ['l10n_fr_account', 'account'],
      autoInstall: ['account'],
      category: 'Accounting/Localizations/Account Charts',
      license: 'LGPL-3',
    });
  });

  test('declares Martinique as its only country', () => {
    expect(MQ_MODULE_MANIFEST.countryCodes).toEqual(['MQ']);
  });
});

import { describe, expect, test } from 'bun:test';

import { L10N_MC_MODULE } from '@odoo/addon-l10n-mc';

describe('L10N_MC_MODULE (l10n_mc/__manifest__.py:3-18)', () => {
  test('pins the manifest fields that drive localization selection', () => {
    expect(L10N_MC_MODULE).toEqual({
      name: 'Monaco - Accounting',
      countryCodes: ['MC'],
      depends: ['l10n_fr_account', 'account'],
      autoInstall: ['account'],
      category: 'Accounting/Localizations/Account Charts',
      license: 'LGPL-3',
    });
  });

  test('auto-installs on the modules it depends on', () => {
    for (const dependency of L10N_MC_MODULE.autoInstall) {
      expect(L10N_MC_MODULE.depends).toContain(dependency);
    }
  });

  test('does not depend on itself', () => {
    expect(L10N_MC_MODULE.depends).not.toContain('l10n_mc');
  });
});

import { describe, expect, test } from 'bun:test';

import { L10N_RE_MANIFEST } from '@odoo/addon-l10n-re';

describe('L10N_RE_MANIFEST (l10n_re/__manifest__.py:1-16)', () => {
  test('pins the manifest of the Odoo 20 addon', () => {
    expect(L10N_RE_MANIFEST).toEqual({
      name: 'Reunion - Accounting',
      countries: ['re'],
      depends: ['l10n_fr_account', 'account'],
      autoInstall: ['account'],
    });
  });
});

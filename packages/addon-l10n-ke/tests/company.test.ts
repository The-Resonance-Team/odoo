import { describe, expect, test } from 'bun:test';

import { keOscuIsActive } from '@odoo/addon-l10n-ke';

describe('res.company.l10n_ke_oscu_is_active (l10n_ke/models/res_company.py:16-18)', () => {
  test('the community compute is always false', () => {
    expect(keOscuIsActive()).toBe(false);
  });
});

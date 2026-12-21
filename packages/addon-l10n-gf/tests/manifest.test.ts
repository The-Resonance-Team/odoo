import { describe, expect, test } from 'bun:test';

import { GF_COUNTRY_CODE, L10N_GF_MANIFEST, L10N_GF_MODULE } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_gf/__manifest__.py at commit
// 67611077d3ee. l10n_gf has no models or data of its own.
describe('l10n_gf manifest (__manifest__.py:1-16)', () => {
  test('the module is l10n_gf for country gf', () => {
    expect(L10N_GF_MODULE).toBe('l10n_gf');
    expect(GF_COUNTRY_CODE).toBe('gf');
    expect(L10N_GF_MANIFEST.countries).toEqual(['gf']);
  });

  test('display metadata is transcribed exactly', () => {
    expect(L10N_GF_MANIFEST.name).toBe('Guyana - Accounting');
    expect(L10N_GF_MANIFEST.icon).toBe('/account/static/description/l10n.png');
    expect(L10N_GF_MANIFEST.author).toBe('Odoo SA');
    expect(L10N_GF_MANIFEST.category).toBe('Accounting/Localizations/Account Charts');
    expect(L10N_GF_MANIFEST.license).toBe('LGPL-3');
  });

  test('the description keeps the Python triple-quote newlines', () => {
    expect(L10N_GF_MANIFEST.description).toBe(
      '\nThis is the base module to manage the accounting chart for Guiana.\n',
    );
  });

  test('it depends on the French chart and auto-installs with account', () => {
    expect(L10N_GF_MANIFEST.depends).toEqual(['l10n_fr_account', 'account']);
    expect(L10N_GF_MANIFEST.autoInstall).toEqual(['account']);
  });
});

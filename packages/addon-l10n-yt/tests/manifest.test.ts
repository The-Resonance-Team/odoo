import { describe, expect, test } from 'bun:test';

import { L10N_YT_MANIFEST } from '../index';

// Expected values transcribed from
// odoo-old/addons/l10n_yt/__manifest__.py:1-16.

describe('l10n_yt manifest contract', () => {
  test('keeps the Odoo module name and category', () => {
    expect(L10N_YT_MANIFEST.name).toBe('Mayotte - Accounting');
    expect(L10N_YT_MANIFEST.category).toBe('Accounting/Localizations/Account Charts');
    expect(L10N_YT_MANIFEST.author).toBe('Odoo SA');
    expect(L10N_YT_MANIFEST.license).toBe('LGPL-3');
  });

  test('declares Mayotte and the chart dependencies in Odoo order', () => {
    expect(L10N_YT_MANIFEST.countries).toEqual(['yt']);
    expect(L10N_YT_MANIFEST.depends).toEqual(['l10n_fr_account', 'account']);
    expect(L10N_YT_MANIFEST.autoInstall).toEqual(['account']);
  });

  test('keeps the description exactly as the manifest triple-quoted string', () => {
    expect(L10N_YT_MANIFEST.description).toBe(
      '\nThis is the base module to manage the accounting chart for Mayotte.\n',
    );
    expect(L10N_YT_MANIFEST.icon).toBe('/account/static/description/l10n.png');
  });
});

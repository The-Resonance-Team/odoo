// l10n_gf module metadata.
//
// Source: odoo-old/addons/l10n_gf/__manifest__.py:1-16 (Odoo 20 @ 67611077d3ee).
// l10n_gf has no models, fields or data files of its own: the manifest is its
// whole declarative content besides translations.

/** Technical module name, from the addon directory (`l10n_gf`). */
export const L10N_GF_MODULE = 'l10n_gf';

/**
 * The only country the manifest declares (`countries: ['gf']`,
 * __manifest__.py:4). The chart template code is the same string, `gf`.
 */
export const GF_COUNTRY_CODE = 'gf';

/** The manifest keys this port represents, in Odoo's own order. */
export interface L10nGfManifest {
  readonly name: string;
  readonly icon: string;
  readonly countries: readonly string[];
  readonly author: string;
  readonly category: string;
  readonly description: string;
  readonly depends: readonly string[];
  readonly autoInstall: readonly string[];
  readonly license: string;
}

/**
 * `__manifest__.py` as a value. `auto_install` is `autoInstall`; every other
 * key keeps its Odoo name. The description keeps the Python triple-quoted
 * string's leading and trailing newlines.
 */
export const L10N_GF_MANIFEST = {
  name: 'Guyana - Accounting',
  icon: '/account/static/description/l10n.png',
  countries: [GF_COUNTRY_CODE],
  author: 'Odoo SA',
  category: 'Accounting/Localizations/Account Charts',
  description: `
This is the base module to manage the accounting chart for Guiana.
`,
  depends: ['l10n_fr_account', 'account'],
  autoInstall: ['account'],
  license: 'LGPL-3',
} as const satisfies L10nGfManifest;

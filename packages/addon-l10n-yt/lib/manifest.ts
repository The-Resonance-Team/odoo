/**
 * The manifest contract of Odoo 20's l10n_yt addon.
 *
 * Transcribed from odoo-old/addons/l10n_yt/__manifest__.py:1-16. l10n_yt has
 * no Python code and no data files of its own, so this declarative contract is
 * the addon's whole pure surface.
 */
export interface L10nYtManifest {
  /** Module short description (Odoo's `name`). */
  readonly name: string;
  readonly icon: string;
  /** Country codes exactly as declared, lower-case (Odoo's `countries`). */
  readonly countries: readonly string[];
  readonly author: string;
  readonly category: string;
  readonly description: string;
  /** Modules l10n_yt depends on, in declaration order. */
  readonly depends: readonly string[];
  /** Modules whose installation makes l10n_yt auto-install. */
  readonly autoInstall: readonly string[];
  readonly license: string;
}

export const L10N_YT_MANIFEST = {
  name: 'Mayotte - Accounting',
  icon: '/account/static/description/l10n.png',
  countries: ['yt'],
  author: 'Odoo SA',
  category: 'Accounting/Localizations/Account Charts',
  description: '\nThis is the base module to manage the accounting chart for Mayotte.\n',
  depends: ['l10n_fr_account', 'account'],
  autoInstall: ['account'],
  license: 'LGPL-3',
} as const satisfies L10nYtManifest;

/**
 * Declaration of the `l10n_mc` addon.
 *
 * At the pin the addon's whole tree is `__init__.py` (the license header only),
 * `__manifest__.py` and `i18n/`. Monaco's chart data is registered by
 * `l10n_fr_account` (see `./template`), so the manifest is the only
 * Monaco-owned configuration.
 */

/**
 * The manifest fields that drive localization selection and installation.
 *
 * Odoo keeps manifest keys snake_case and stores country codes exactly as in
 * `res.country` (Monaco's record `base.mc` declares `mc`, lowercase). The
 * rewrite uses uppercase ISO codes (VN, US, GB), so `countryCodes` is
 * normalized to `MC`; the dependency names stay Odoo module names.
 */
export interface L10nMcModule {
  /** Manifest `name`. */
  readonly name: string;
  /** Manifest `countries`: selects this localization for the company country. */
  readonly countryCodes: readonly string[];
  /** Manifest `depends`: modules loaded before this one. */
  readonly depends: readonly string[];
  /** Manifest `auto_install`: installing all of these installs `l10n_mc`. */
  readonly autoInstall: readonly string[];
  /** Manifest `category`. */
  readonly category: string;
  /** Manifest `license`. */
  readonly license: string;
}

/**
 * The `l10n_mc` manifest as data (`l10n_mc/__manifest__.py:3-18`).
 *
 * `auto_install: ['account']` means the addon installs automatically whenever
 * `account` is installed, and `countries: ['mc']` makes it the chart offered
 * for a Monaco company.
 */
export const L10N_MC_MODULE: L10nMcModule = {
  name: 'Monaco - Accounting',
  countryCodes: ['MC'],
  depends: ['l10n_fr_account', 'account'],
  autoInstall: ['account'],
  category: 'Accounting/Localizations/Account Charts',
  license: 'LGPL-3',
};

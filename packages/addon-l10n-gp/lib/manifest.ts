/**
 * The Odoo 20 l10n_gp module declaration as data.
 *
 * l10n_gp ships no Python model, view, data or report file: it is a marker
 * addon that declares Guadeloupe as its country and installs the French
 * accounting chart. Its whole own behavior is the manifest below
 * (l10n_gp/__manifest__.py:1-16); what it turns on lives in its
 * l10n_fr_account dependency (see ./chart-template.ts and
 * ./fiscal-position.ts).
 */

/** The manifest keys this port reads. */
export interface GpModuleManifest {
  /** `name`. */
  readonly name: string;
  /**
   * `countries`, uppercase ISO codes: res.country normalizes codes on create
   * (odoo/addons/base/models/res_country.py:147-152).
   */
  readonly countryCodes: readonly string[];
  /** `depends`. */
  readonly depends: readonly string[];
  /** `auto_install`: the modules whose installation auto-installs this one. */
  readonly autoInstall: readonly string[];
  /** `category`. */
  readonly category: string;
  /** `license`. */
  readonly license: string;
}

/** l10n_gp/__manifest__.py:1-16. */
export const GP_MODULE_MANIFEST: GpModuleManifest = {
  name: 'Guadeloupe - Accounting',
  countryCodes: ['GP'],
  depends: ['l10n_fr_account', 'account'],
  autoInstall: ['account'],
  category: 'Accounting/Localizations/Account Charts',
  license: 'LGPL-3',
};

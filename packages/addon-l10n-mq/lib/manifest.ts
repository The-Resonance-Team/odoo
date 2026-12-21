/**
 * The Odoo 20 l10n_mq module declaration as data.
 *
 * l10n_mq ships no Python model, view, data or report file: it is a marker
 * addon that declares Martinique as its country and installs the French
 * accounting chart. Its whole own behavior is the manifest below
 * (l10n_mq/__manifest__.py:1-16); what it turns on lives in its
 * l10n_fr_account dependency (see ./chart-template.ts and ./fiscal-position.ts).
 */

/** The manifest keys this port reads. */
export interface MqModuleManifest {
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

/** l10n_mq/__manifest__.py:1-16. */
export const MQ_MODULE_MANIFEST: MqModuleManifest = {
  name: 'Martinique - Accounting',
  countryCodes: ['MQ'],
  depends: ['l10n_fr_account', 'account'],
  autoInstall: ['account'],
  category: 'Accounting/Localizations/Account Charts',
  license: 'LGPL-3',
};

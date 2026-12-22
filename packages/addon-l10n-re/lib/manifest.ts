/**
 * The Odoo 20 `l10n_re` addon manifest, ported as data.
 *
 * Source: `l10n_re/__manifest__.py:1-16` (Odoo 20). In Odoo 20 the addon ships
 * no models or data of its own (`l10n_re/__init__.py` is empty): it declares a
 * French-territory accounting chart that depends on `l10n_fr_account` and
 * `account`, and is auto-installed together with `account`.
 */
export interface L10nReManifest {
  readonly name: string;
  /** Country codes exactly as the manifest declares them (lower-case). */
  readonly countries: readonly string[];
  readonly depends: readonly string[];
  /** Modules whose installation auto-installs this addon. */
  readonly autoInstall: readonly string[];
}

export const L10N_RE_MANIFEST: L10nReManifest = {
  name: 'Reunion - Accounting',
  countries: ['re'],
  depends: ['l10n_fr_account', 'account'],
  autoInstall: ['account'],
};

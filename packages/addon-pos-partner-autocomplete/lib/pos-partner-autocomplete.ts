/**
 * Pure decisions for the Odoo 20 `pos_partner_autocomplete` link addon.
 *
 * The addon has no Python models or controllers at the pinned ref. Its only
 * effects are: auto-install when both dependencies are installed, and inject
 * the partner-autocomplete frontend assets into the POS asset bundle so the
 * POS frontend can autocomplete partners without making POS depend on
 * partner_autocomplete directly.
 */

/** Odoo module names this addon depends on (manifest `depends`). */
export const POS_PARTNER_AUTOCOMPLETE_DEPENDS = [
  'partner_autocomplete',
  'point_of_sale',
] as const;

export type PosPartnerAutocompleteDependency =
  (typeof POS_PARTNER_AUTOCOMPLETE_DEPENDS)[number];

/**
 * Manifest fields that drive installation and asset wiring.
 *
 * `autoInstall` is `true` (Odoo `auto_install: True`): the addon installs
 * automatically when every dependency is already installed.
 */
export interface PosPartnerAutocompleteModule {
  /** Manifest `name`. */
  readonly name: string;
  /** Manifest `category`. */
  readonly category: string;
  /** Manifest `summary`. */
  readonly summary: string;
  /** Manifest `depends` (Odoo module names, in manifest order). */
  readonly depends: readonly PosPartnerAutocompleteDependency[];
  /** Manifest `auto_install`. */
  readonly autoInstall: true;
  /** Manifest `author`. */
  readonly author: string;
  /** Manifest `license`. */
  readonly license: string;
}

/** The `pos_partner_autocomplete` manifest as data (__manifest__.py). */
export const POS_PARTNER_AUTOCOMPLETE_MODULE: PosPartnerAutocompleteModule = {
  name: 'POS Partner Autocomplete',
  category: 'Sales/Point of Sale',
  summary: 'Link module between Partner Autocomplete and Point of Sale',
  depends: POS_PARTNER_AUTOCOMPLETE_DEPENDS,
  autoInstall: true,
  author: 'Odoo S.A.',
  license: 'LGPL-3',
};

/** One frontend asset bundle injection declared by the addon. */
export interface PosAssetBundlePatch {
  /** Target Odoo asset bundle name. */
  readonly bundle: string;
  /** Glob added to the bundle (as declared in the manifest). */
  readonly glob: string;
}

/**
 * Asset bundle patches declared by `pos_partner_autocomplete`.
 *
 * The addon adds partner autocomplete's frontend sources to the POS bundle so
 * the autocomplete service is available in the POS frontend.
 */
export const POS_PARTNER_AUTOCOMPLETE_ASSET_PATCHES: readonly PosAssetBundlePatch[] = [
  {
    bundle: 'point_of_sale._assets_pos',
    glob: 'partner_autocomplete/static/src/**/*',
  },
];

/**
 * Whether Odoo would auto-install this addon given the installed modules.
 *
 * Mirrors `auto_install: True`: install only when every declared dependency is
 * present. The check is case-sensitive and uses Odoo module names.
 */
export function isAutoInstallable(
  installedModules: ReadonlySet<string> | readonly string[],
): boolean {
  const installed =
    installedModules instanceof Set
      ? installedModules
      : new Set(installedModules);
  return POS_PARTNER_AUTOCOMPLETE_DEPENDS.every((dep) => installed.has(dep));
}

/**
 * Static data of Odoo 20 `l10n_eu_oss`: tag definitions and uninstall targets.
 */

/** One `account.account.tag` record of `data/account_account_tag.xml`. */
export interface AccountTagDefinition {
  readonly xmlId: string;
  readonly name: string;
  readonly applicability: 'taxes' | 'products';
}

/**
 * `tag_oss`, the tag every OSS repartition line carries.
 * Source: `data/account_account_tag.xml:5-17`.
 */
export const OSS_TAG: AccountTagDefinition = {
  xmlId: 'l10n_eu_oss.tag_oss',
  name: 'OSS',
  applicability: 'taxes',
};

/**
 * `tag_eu_import`, the "non-EU origin" product tag.
 * Source: `data/account_account_tag.xml:19-31`.
 */
export const EU_IMPORT_TAG: AccountTagDefinition = {
  xmlId: 'l10n_eu_oss.tag_eu_import',
  name: 'non-EU origin',
  applicability: 'products',
};

/** Module name of the addon; its data carry this `ir.model.data` module. */
export const OSS_MODULE = 'l10n_eu_oss';

/**
 * Models whose `l10n_eu_oss` xml ids the uninstall hook deletes.
 * Source: `__init__.py:6-7`.
 */
export const OSS_UNINSTALL_MODELS = ['account.tax.group', 'account.account'] as const;

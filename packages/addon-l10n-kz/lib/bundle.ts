// Kazakhstan chart/tax deployment bundle (generated once; never reads
// odoo-old at runtime).
//
// Provenance: generated from the pinned Odoo 20 l10n_kz sources:
//   addons/l10n_kz/data/template/account.account-kz.csv (280 accounts)
//   addons/l10n_kz/data/template/account.tax.group-kz.csv (4 tax groups)
//   addons/l10n_kz/data/template/account.fiscal.position-kz.csv (3 positions)
//   addons/l10n_kz/data/template/account.tax-kz.csv
//     (24 taxes, 96 repartition lines: 24 inline first lines plus 72
//     continuation rows, 15 distinct tag names)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running
// generate/bundle.ts against the pinned sources and re-verifying every count.

import rawBundle from './bundle.json';

/** A translated label: en_US msgid plus the ru translation when one exists. */
export interface KzTranslatedText {
  readonly en_US?: string;
  readonly ru?: string;
}

export interface KzAccountBundleRow {
  readonly xmlid: string;
  readonly name: KzTranslatedText;
  readonly code: string;
  readonly accountType: string;
  /** account.account.tag names from the CSV tag_ids column (none in KZ). */
  readonly tagNames: readonly string[];
  /** null when the CSV leaves the cell empty (ORM default applies). */
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
}

export interface KzTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: KzTranslatedText;
  /** res.country.code from the country_id ref; all KZ groups are KZ. */
  readonly countryCode: string | null;
}

export interface KzFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: KzTranslatedText;
  readonly autoApply: boolean;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
}

export interface KzRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface KzTaxBundleRow {
  readonly xmlid: string;
  readonly name: KzTranslatedText;
  readonly description: KzTranslatedText;
  readonly invoiceLabel: string;
  /** Exact CSV decimal text (percent taxes carry 12.0, 0.0, 20.0). */
  readonly amount: string;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxScope: string | null;
  readonly taxGroupXmlid: string | null;
  readonly originalTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  readonly repartitionLines: readonly KzRepartitionBundleRow[];
}

interface KzRawBundle {
  readonly accounts: readonly KzAccountBundleRow[];
  readonly taxGroups: readonly KzTaxGroupBundleRow[];
  readonly fiscalPositions: readonly KzFiscalPositionBundleRow[];
  readonly taxes: readonly KzTaxBundleRow[];
  readonly tagNames: readonly string[];
}

const bundle = rawBundle as unknown as KzRawBundle;

export const KZ_ACCOUNTS: readonly KzAccountBundleRow[] = bundle.accounts;
export const KZ_TAX_GROUPS: readonly KzTaxGroupBundleRow[] = bundle.taxGroups;
export const KZ_FISCAL_POSITIONS: readonly KzFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const KZ_TAXES: readonly KzTaxBundleRow[] = bundle.taxes;
export const KZ_TAG_NAMES: readonly string[] = bundle.tagNames;

// Algeria chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_dz/data/template/account.account-dz.csv (294 accounts)
//   addons/l10n_dz/data/template/account.tax-dz.csv (42 taxes, all percent,
//     168 repartition lines = 42 first lines + 126 continuations, 56 distinct
//     repartition tag names, 101 tax-to-fiscal-position links, 21
//     tax-alternative links)
//   addons/l10n_dz/data/template/account.tax.group-dz.csv (3 groups)
//   addons/l10n_dz/data/template/account.fiscal.position-dz.csv (4 positions)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface DzTranslatedText {
  readonly en_US?: string;
  readonly fr_FR?: string;
}

export interface DzAccountBundleRow {
  readonly xmlid: string;
  readonly name: DzTranslatedText;
  readonly code: string;
  readonly accountType: string;
  /** account.account.tag xmlids (account module tags such as account.account_tag_operating). */
  readonly tagXmlids: readonly string[];
  /** CSV value; null when the cell is empty (Odoo default false). */
  readonly reconcile: boolean | null;
}

export interface DzTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: DzTranslatedText;
  readonly countryCode: string;
}

export interface DzFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: DzTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  /** Null for the Exemption, Export/Import and EU Free Trade positions. */
  readonly countryCode: string | null;
  /** account.europe_vat for the EU Free Trade position, else null. */
  readonly countryGroupXmlid: string | null;
}

export interface DzRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo default 100 when the cell is empty. */
  readonly factorPercent: string;
  /** Tag names (not xmlids) as the tax CSV writes them, split on '||'. */
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface DzTaxBundleRow {
  readonly xmlid: string;
  readonly sequence: number | null;
  readonly name: DzTranslatedText;
  readonly description: DzTranslatedText | null;
  readonly invoiceLabel: DzTranslatedText | null;
  /** Exact CSV decimal text; null for a group tax (Odoo amount default 0.0). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  /** Empty CSV cell means the Odoo field default true. */
  readonly active: boolean;
  readonly fiscalPositionXmlids: readonly string[];
  /** Taxes this one replaces (original_tax_ids; dest = this tax, src = listed). */
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly DzRepartitionBundleRow[];
}

export interface DzBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly alternativeLinks: number;
}

const bundle = rawBundle as {
  provenance: Record<string, unknown>;
  counts: DzBundleCounts;
  accounts: readonly DzAccountBundleRow[];
  taxGroups: readonly DzTaxGroupBundleRow[];
  fiscalPositions: readonly DzFiscalPositionBundleRow[];
  taxes: readonly DzTaxBundleRow[];
  tagNames: readonly string[];
};

export const DZ_PROVENANCE = bundle.provenance;
export const DZ_COUNTS = bundle.counts;
export const DZ_ACCOUNTS: readonly DzAccountBundleRow[] = bundle.accounts;
export const DZ_TAX_GROUPS: readonly DzTaxGroupBundleRow[] = bundle.taxGroups;
export const DZ_FISCAL_POSITIONS: readonly DzFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const DZ_TAXES: readonly DzTaxBundleRow[] = bundle.taxes;
export const DZ_TAG_NAMES: readonly string[] = bundle.tagNames;

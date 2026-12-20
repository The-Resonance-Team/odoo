// Sweden chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_se/data/template/account.account-se.csv (332 rows)
//   addons/l10n_se/data/template/account.account-se_K2.csv (856 rows)
//   addons/l10n_se/data/template/account.account-se_K3.csv (26 rows)
//   addons/l10n_se/data/template/account.tax-se.csv (35 taxes, 176 repartition
//     lines counting the inline first line on each tax row plus continuation rows)
//   addons/l10n_se/data/template/account.tax.group-se.csv (4 groups)
//   addons/l10n_se/data/template/account.fiscal.position-se.csv (4 positions,
//     16 account mappings)
//   addons/l10n_se/data/account.account.tag.csv (41 account tags)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface SeTranslatedText {
  readonly en_US?: string;
  readonly sv_SE?: string;
}

/** The three SE chart templates: se is the root, K2 extends se, K3 extends K2. */
export type SeChartVariant = 'se' | 'se_K2' | 'se_K3';

export const SE_CHART_VARIANTS: readonly SeChartVariant[] = ['se', 'se_K2', 'se_K3'];

export interface SeAccountBundleRow {
  readonly xmlid: string;
  readonly code: string;
  readonly name: SeTranslatedText;
  readonly accountType: string;
  /** Account/product tag xmlids (l10n_se.account_tag_*). */
  readonly tagXmlids: readonly string[];
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
}

export interface SeAccountTagBundleRow {
  readonly xmlid: string;
  readonly name: SeTranslatedText;
  readonly applicability: string;
}

export interface SeTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: SeTranslatedText;
  readonly countryCode: string;
  /** POS receipt letter (A-D), null when the CSV has none. */
  readonly posReceiptLabel: string | null;
}

export interface SeFiscalPositionAccountMapping {
  readonly sourceXmlid: string;
  readonly destinationXmlid: string;
}

export interface SeFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly name: SeTranslatedText;
  readonly autoApply: boolean;
  readonly countryCode: string | null;
  readonly vatRequired: boolean | null;
  readonly sequence: number;
  readonly countryGroupXmlid: string | null;
  readonly accountMappings: readonly SeFiscalPositionAccountMapping[];
}

export interface SeRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Tax tag names (account.account.tag.name), split on '||'. */
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
  readonly factorPercent: string;
}

export interface SeTaxBundleRow {
  readonly xmlid: string;
  readonly name: SeTranslatedText;
  readonly description: SeTranslatedText;
  readonly invoiceLabel: SeTranslatedText;
  readonly amount: string | null;
  /** Odoo default 'percent': the SE CSV has no amount_type column. */
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly invoiceLegalNotes: string | null;
  readonly repartitionLines: readonly SeRepartitionBundleRow[];
}

export interface SeBundleCounts {
  readonly accountsSe: number;
  readonly accountsSeK2: number;
  readonly accountsSeK3: number;
  readonly accountTags: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly fiscalPositionAccountMappings: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly repartitionTagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
}

const bundle = rawBundle as {
  provenance: Record<string, unknown>;
  counts: SeBundleCounts;
  accountTags: readonly SeAccountTagBundleRow[];
  accounts: Readonly<Record<SeChartVariant, readonly SeAccountBundleRow[]>>;
  taxGroups: readonly SeTaxGroupBundleRow[];
  fiscalPositions: readonly SeFiscalPositionBundleRow[];
  taxes: readonly SeTaxBundleRow[];
};

export const SE_PROVENANCE = bundle.provenance;
export const SE_COUNTS = bundle.counts;
export const SE_ACCOUNT_TAGS: readonly SeAccountTagBundleRow[] = bundle.accountTags;
export const SE_ACCOUNTS: Readonly<Record<SeChartVariant, readonly SeAccountBundleRow[]>> =
  bundle.accounts;
export const SE_TAX_GROUPS: readonly SeTaxGroupBundleRow[] = bundle.taxGroups;
export const SE_FISCAL_POSITIONS: readonly SeFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const SE_TAXES: readonly SeTaxBundleRow[] = bundle.taxes;

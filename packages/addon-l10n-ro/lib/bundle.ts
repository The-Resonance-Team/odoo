// Romania chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_ro/data/template/account.account-ro.csv (579 accounts)
//   addons/l10n_ro/data/template/account.tax.group-ro.csv (18 tax groups)
//   addons/l10n_ro/data/template/account.fiscal.position-ro.csv (9 positions)
//   addons/l10n_ro/data/template/account.tax-ro.csv (75 taxes, all percent;
//     340 repartition lines counting the inline first line on each tax row
//     plus continuation rows; 41 distinct repartition tag names; 168
//     original_tax_ids links; 109 tax-to-fiscal-position links)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface RoTranslatedText {
  readonly en_US?: string;
  readonly ro_RO?: string;
}

export interface RoAccountBundleRow {
  readonly xmlid: string;
  readonly name: RoTranslatedText;
  readonly code: string;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
}

export interface RoTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: RoTranslatedText;
  readonly countryCode: string;
}

export interface RoFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: RoTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  /** Null for the positions with no country (intra-community and exempt regimes). */
  readonly countryCode: string | null;
  /** `country_group_id`; account.europe_vat for the EU positions. */
  readonly countryGroupXmlid: string | null;
}

export interface RoRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo default 100 when the row has no value. */
  readonly factorPercent: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface RoTaxBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: RoTranslatedText;
  readonly description: RoTranslatedText | null;
  readonly invoiceLabel: RoTranslatedText | null;
  /** Exact CSV decimal text; Odoo amount default 0.0 applies when absent. */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly active: boolean;
  readonly taxGroupXmlid: string | null;
  readonly taxExigibility: string | null;
  readonly cashBasisTransitionAccountXmlid: string | null;
  /** Taxes this one replaces (`original_tax_ids`; dest = this tax, src = listed). */
  readonly originalTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  readonly includeBaseAmount: boolean;
  readonly repartitionLines: readonly RoRepartitionBundleRow[];
}

export interface RoBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly alternativeLinks: number;
  readonly fiscalPositionLinks: number;
}

const bundle = rawBundle as unknown as {
  provenance: Record<string, unknown>;
  counts: RoBundleCounts;
  accounts: readonly RoAccountBundleRow[];
  taxGroups: readonly RoTaxGroupBundleRow[];
  fiscalPositions: readonly RoFiscalPositionBundleRow[];
  taxes: readonly RoTaxBundleRow[];
  tagNames: readonly string[];
};

export const RO_PROVENANCE = bundle.provenance;
export const RO_COUNTS = bundle.counts;
export const RO_ACCOUNTS: readonly RoAccountBundleRow[] = bundle.accounts;
export const RO_TAX_GROUPS: readonly RoTaxGroupBundleRow[] = bundle.taxGroups;
export const RO_FISCAL_POSITIONS: readonly RoFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const RO_TAXES: readonly RoTaxBundleRow[] = bundle.taxes;
export const RO_TAG_NAMES: readonly string[] = bundle.tagNames;

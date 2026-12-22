// Oman chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_om/data/template/account.account-om.csv (172 rows: 143 accounts
//     and 29 inactive group rows; every row has a 6-digit code or code range)
//   addons/l10n_om/data/template/account.tax.group-om.csv (4 groups)
//   addons/l10n_om/data/template/account.tax-om.csv (13 taxes: 12 percent,
//     1 division; 56 repartition lines counting the inline first line on each
//     tax row plus continuation rows; 48 tag entries, multi-tag cells split on
//     '||')
//   addons/l10n_om/data/template/account.fiscal.position-om.csv (2 positions,
//     12 tax links)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** A translated text as Odoo stores it: language code to value. */
export interface OmTranslatedText {
  readonly en_US?: string;
  /** Odoo language 'ar' (res.lang base.lang_ar, iso code ar_001). */
  readonly ar?: string;
}

export interface OmAccountBundleRow {
  readonly xmlid: string;
  readonly name: OmTranslatedText;
  /** Six-digit code (code_digits '6'), a code range for group rows, or null. */
  readonly code: string | null;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  /** False marks an inactive group row in the CSV; null means Odoo's default. */
  readonly active: boolean | null;
  readonly parentXmlid: string | null;
}

export interface OmTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: OmTranslatedText;
  readonly countryCode: string;
}

export interface OmFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: OmTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly active: boolean;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
}

export interface OmRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly factorPercent: string;
  /** Tax tag names, in CSV order (a cell may hold several, split on '||'). */
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface OmTaxBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: OmTranslatedText;
  /** Only the Arabic description exists in the CSV (description@ar). */
  readonly description: OmTranslatedText;
  readonly invoiceLabel: OmTranslatedText;
  readonly priceInclude: boolean | null;
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly includeBaseAmount: boolean;
  readonly priceIncludeOverride: string | null;
  readonly isBaseAffected: boolean | null;
  readonly repartitionLines: readonly OmRepartitionBundleRow[];
}

export interface OmBundleCounts {
  readonly accountRows: number;
  readonly accountGroups: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly divisionTaxes: number;
  readonly repartitionLines: number;
  readonly tagEntries: number;
  readonly fiscalPositionLinks: number;
}

export interface OmBundleProvenance {
  readonly module: string;
  readonly template: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

const bundle = rawBundle as {
  provenance: OmBundleProvenance;
  counts: OmBundleCounts;
  accounts: readonly OmAccountBundleRow[];
  taxGroups: readonly OmTaxGroupBundleRow[];
  fiscalPositions: readonly OmFiscalPositionBundleRow[];
  taxes: readonly OmTaxBundleRow[];
};

export const OM_PROVENANCE: OmBundleProvenance = bundle.provenance;
export const OM_COUNTS: OmBundleCounts = bundle.counts;
export const OM_ACCOUNTS: readonly OmAccountBundleRow[] = bundle.accounts;
export const OM_TAX_GROUPS: readonly OmTaxGroupBundleRow[] = bundle.taxGroups;
export const OM_FISCAL_POSITIONS: readonly OmFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const OM_TAXES: readonly OmTaxBundleRow[] = bundle.taxes;

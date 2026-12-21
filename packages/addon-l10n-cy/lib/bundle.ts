// Cyprus chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_cy/data/template/account.account-cy.csv (170 accounts)
//   addons/l10n_cy/data/template/account.tax.group-cy.csv (5 tax groups)
//   addons/l10n_cy/data/template/account.fiscal.position-cy.csv (5 positions)
//   addons/l10n_cy/data/template/account.tax-cy.csv
//     (29 taxes: 29 percent leaves; 124 repartition lines; 11 distinct
//     repartition tag names)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every counts entry.
import rawBundle from './bundle.json';

/**
 * A translated field. The CSV columns are `name` (the English msgid),
 * `name@el` (Greek, Odoo language el_GR) and `name@tr` (Turkish, tr_TR).
 */
export interface CyTranslatedText {
  readonly en_US?: string;
  readonly el_GR?: string;
  readonly tr_TR?: string;
}

export interface CyAccountBundleRow {
  readonly xmlid: string;
  readonly name: CyTranslatedText;
  readonly code: string;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly active: boolean | null;
  readonly parentXmlid: string | null;
  readonly depreciationModelXmlid: string | null;
}

export interface CyTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: CyTranslatedText;
  readonly countryCode: string;
  /** `preceding_subtotal` (translated char); null when absent. */
  readonly precedingSubtotal: CyTranslatedText | null;
}

export interface CyFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: CyTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly active: boolean;
  readonly countryCode: string | null;
  /** `country_group_id` xmlid (account.europe_vat) or null. */
  readonly countryGroupXmlid: string | null;
}

export interface CyRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo default 100 when the row has no value. */
  readonly factorPercent: string;
  /** Explicit CSV value; null means Odoo computes it. */
  readonly useInTaxClosing: boolean | null;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface CyTaxBundleRow {
  readonly xmlid: string;
  readonly name: CyTranslatedText;
  readonly description: CyTranslatedText | null;
  readonly invoiceLabel: CyTranslatedText | null;
  /** Exact CSV decimal text; null for group taxes (Odoo amount default 0.0 applies). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  /** `tax_scope`; null when absent. */
  readonly taxScope: string | null;
  /** `sequence`; Odoo default 1. */
  readonly sequence: number;
  readonly active: boolean;
  readonly taxGroupXmlid: string | null;
  readonly childrenTaxXmlids: readonly string[];
  /** Taxes this one replaces (`original_tax_ids`; dest = this tax, src = listed). */
  readonly originalTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  readonly includeBaseAmount: boolean;
  readonly invoiceLegalNotes: CyTranslatedText | null;
  readonly repartitionLines: readonly CyRepartitionBundleRow[];
}

export interface CyBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly filiationLinks: number;
  readonly alternativeLinks: number;
  readonly fiscalPositionLinks: number;
}

const bundle = rawBundle as {
  provenance: Record<string, unknown>;
  counts: CyBundleCounts;
  accounts: readonly CyAccountBundleRow[];
  taxGroups: readonly CyTaxGroupBundleRow[];
  fiscalPositions: readonly CyFiscalPositionBundleRow[];
  taxes: readonly CyTaxBundleRow[];
  tagNames: readonly string[];
};

export const CY_PROVENANCE = bundle.provenance;
export const CY_COUNTS = bundle.counts;
export const CY_ACCOUNTS: readonly CyAccountBundleRow[] = bundle.accounts;
export const CY_TAX_GROUPS: readonly CyTaxGroupBundleRow[] = bundle.taxGroups;
export const CY_FISCAL_POSITIONS: readonly CyFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const CY_TAXES: readonly CyTaxBundleRow[] = bundle.taxes;
export const CY_TAG_NAMES: readonly string[] = bundle.tagNames;

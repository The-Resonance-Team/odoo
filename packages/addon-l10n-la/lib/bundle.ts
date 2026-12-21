/**
 * Laos (l10n_la) chart and tax definitions as a pure data bundle.
 *
 * Generated once from the pinned Odoo 20 sources (odoo-old @67611077d3ee) and
 * never read from the Odoo tree at runtime. Data lives in bundle.json; this
 * file is its typed surface. Provenance:
 *   data/template/account.account-la.csv (543 rows)
 *   data/template/account.depreciation.model-la.csv (6 rows)
 *   data/template/account.fiscal.position-la.csv (3 rows)
 *   data/template/account.tax-la.csv (19 taxes, 72 repartition lines)
 *   data/template/account.tax.group-la.csv (5 rows)
 */
import rawBundle from './bundle.json';

/** Odoo translated field: the English source plus the Lao translation. */
export interface LaTranslatedText {
  readonly en_US?: string;
  readonly lo_LA?: string;
}

/** One account.account row of the Laos chart (account.account-la.csv). */
export interface LaAccountBundleRow {
  readonly xmlid: string;
  readonly name: LaTranslatedText;
  /** The official Ministry of Finance code, unpadded (code_digits is '3'). */
  readonly code: string | null;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly active: boolean | null;
  readonly parentXmlid: string | null;
  readonly depreciationModelXmlid: string | null;
  /** Account/product tag xmlids (not tax tags). */
  readonly tagXmlids: readonly string[];
}

/** One account.tax.group row (account.tax.group-la.csv). */
export interface LaTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: LaTranslatedText;
  readonly countryCode: string;
  readonly sequence: number;
}

/** One account.fiscal.position row (account.fiscal.position-la.csv). */
export interface LaFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: LaTranslatedText;
  readonly autoApply: boolean;
  /** Null for the Overseas position (the CSV country_id is empty). */
  readonly countryCode: string | null;
}

/** One account.depreciation.model row (account.depreciation.model-la.csv). */
export interface LaDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number | null;
  readonly methodPeriod: number | null;
  readonly methodProgressFactor: string | null;
}

/** One tax repartition line; continuation CSV rows are grouped by their tax. */
export interface LaRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly factorPercent: string;
  readonly useInTaxClosing: boolean | null;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

/** One account.tax row with its repartition lines. */
export interface LaTaxBundleRow {
  readonly xmlid: string;
  readonly name: LaTranslatedText;
  readonly description: LaTranslatedText | null;
  readonly invoiceLabel: LaTranslatedText | null;
  /** Exact CSV decimal text; null when the CSV has no amount (group taxes). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  /** Odoo Integer default 1 when the CSV has no sequence. */
  readonly sequence: number;
  /** Odoo default true; the CSV sets False on the non-deductible import tax. */
  readonly active: boolean;
  /** on_invoice or on_payment (cash basis); null when the CSV is empty. */
  readonly taxExigibility: string | null;
  readonly cashBasisTransitionAccountXmlid: string | null;
  readonly taxGroupXmlid: string | null;
  readonly childrenTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  /** No include_base_amount column in the Laos CSV; Odoo default false. */
  readonly includeBaseAmount: boolean;
  readonly repartitionLines: readonly LaRepartitionBundleRow[];
}

/** Row counts of the bundle, asserted by the generator and pinned in tests. */
export interface LaBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly depreciationModels: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly childrenTaxLinks: number;
  readonly fiscalPositionLinks: number;
  readonly reportColumns: number;
  readonly reportLines: number;
  readonly reportExpressions: number;
}

/** Where the bundle came from. */
export interface LaBundleProvenance {
  readonly module: string;
  readonly template: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

interface LaRawBundle {
  readonly provenance: LaBundleProvenance;
  readonly counts: LaBundleCounts;
  readonly accounts: readonly LaAccountBundleRow[];
  readonly taxGroups: readonly LaTaxGroupBundleRow[];
  readonly fiscalPositions: readonly LaFiscalPositionBundleRow[];
  readonly depreciationModels: readonly LaDepreciationModelBundleRow[];
  readonly taxes: readonly LaTaxBundleRow[];
  readonly tagNames: readonly string[];
}

const bundle = rawBundle as unknown as LaRawBundle;

export const LA_PROVENANCE: LaBundleProvenance = bundle.provenance;
export const LA_COUNTS: LaBundleCounts = bundle.counts;
export const LA_ACCOUNTS: readonly LaAccountBundleRow[] = bundle.accounts;
export const LA_TAX_GROUPS: readonly LaTaxGroupBundleRow[] = bundle.taxGroups;
export const LA_FISCAL_POSITIONS: readonly LaFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const LA_DEPRECIATION_MODELS: readonly LaDepreciationModelBundleRow[] =
  bundle.depreciationModels;
export const LA_TAXES: readonly LaTaxBundleRow[] = bundle.taxes;
/** Distinct repartition tag names, in first-appearance order. */
export const LA_TAG_NAMES: readonly string[] = bundle.tagNames;

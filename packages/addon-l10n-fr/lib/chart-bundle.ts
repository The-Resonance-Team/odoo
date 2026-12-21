/**
 * France chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
 *
 * Provenance: addons/l10n_fr_account template CSVs at Odoo 20 commit
 * 67611077d3ee, emitted by generate/chart-bundle.ts. Data lives in
 * chart-bundle.json (generated deployment data, not linted source); this file
 * is its typed surface. The ORM loader is out of scope: nothing here writes
 * rows, and no runtime behavior is claimed.
 */
import rawBundle from './chart-bundle.json';

export interface FrBundleText {
  readonly en_US?: string;
  readonly fr_FR?: string;
}

export interface FrAccountBundleRow {
  /** Chart template that declares the row: fr, fr_comp or fr_asso. */
  readonly template: string;
  readonly xmlid: string;
  readonly name: FrBundleText;
  readonly code: string;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  /** Odoo's `active` default is true when the CSV has no column. */
  readonly active: boolean;
  readonly tagNames: readonly string[];
  readonly taxXmlids: readonly string[];
  readonly description: FrBundleText;
  readonly depreciationModelXmlid: string | null;
}

export interface FrTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: FrBundleText;
  readonly countryCode: string;
}

export interface FrFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: FrBundleText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly active: boolean;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
}

export interface FrRepartitionBundleRow {
  readonly factorPercent: string;
  readonly repartitionType: string;
  readonly documentType: string;
  readonly accountXmlid: string | null;
  readonly tagNames: readonly string[];
}

export interface FrTaxBundleRow {
  readonly xmlid: string;
  readonly name: FrBundleText;
  readonly description: FrBundleText;
  readonly invoiceLabel: FrBundleText | null;
  /** Exact CSV decimal text; null for group taxes (Odoo default 0.0 applies). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly sequence: number;
  readonly typeTaxUse: string;
  readonly taxScope: string | null;
  readonly includeBaseAmount: boolean;
  readonly taxGroupXmlid: string | null;
  readonly active: boolean;
  readonly taxExigibility: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly ublCiiTaxCategoryCode: string | null;
  readonly ublCiiTaxExemptionReasonCode: string | null;
  readonly repartitionLines: readonly FrRepartitionBundleRow[];
}

export interface FrDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number;
  readonly methodPeriod: number;
  readonly methodProgressFactor: string;
}

export interface FrBundleCounts {
  readonly accounts: number;
  readonly accountsFr: number;
  readonly accountsFrComp: number;
  readonly accountsFrAsso: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly taxTagNames: number;
  readonly accountTagNames: number;
  readonly fiscalPositionLinks: number;
  readonly taxAlternatives: number;
  readonly depreciationModels: number;
}

export interface FrChartBundle {
  readonly provenance: {
    readonly module: string;
    readonly odooCommit: string;
    readonly sources: readonly string[];
  };
  readonly counts: FrBundleCounts;
  readonly accounts: readonly FrAccountBundleRow[];
  readonly taxGroups: readonly FrTaxGroupBundleRow[];
  readonly fiscalPositions: readonly FrFiscalPositionBundleRow[];
  readonly taxes: readonly FrTaxBundleRow[];
  readonly depreciationModels: readonly FrDepreciationModelBundleRow[];
}

const bundle = rawBundle as unknown as FrChartBundle;

export const FR_CHART_BUNDLE: FrChartBundle = bundle;
export const FR_ACCOUNTS: readonly FrAccountBundleRow[] = bundle.accounts;
export const FR_TAX_GROUPS: readonly FrTaxGroupBundleRow[] = bundle.taxGroups;
export const FR_FISCAL_POSITIONS: readonly FrFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const FR_TAXES: readonly FrTaxBundleRow[] = bundle.taxes;
export const FR_DEPRECIATION_MODELS: readonly FrDepreciationModelBundleRow[] =
  bundle.depreciationModels;

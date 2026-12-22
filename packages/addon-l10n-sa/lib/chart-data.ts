// Saudi chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by a one-off
// generator over:
//   addons/l10n_sa/data/template/account.account-sa.csv (244 accounts)
//   addons/l10n_sa/data/template/account.tax-sa.csv (38 taxes, 170 rows = one
//     repartition line per row; the first row of a tax carries its fields)
//   addons/l10n_sa/data/template/account.tax.group-sa.csv (5 groups)
//   addons/l10n_sa/data/template/account.fiscal.position-sa.csv (2 positions)
//   addons/l10n_sa/data/template/account.depreciation.model-sa.csv (5 models)
//   addons/l10n_sa/data/account_data.xml (country VAT label)
//   addons/l10n_sa/data/report_paperformat_data.xml (A4 paperformat)
// Data lives in chart-data.json (generated deployment data, not linted source);
// this file is its typed surface.
//
// A CSV value with no @lang suffix is Odoo's en_US value; @ar is kept verbatim
// under the 'ar' key (the CSV language suffix, not a resolved Odoo language id).
// Empty CSV cells stay null so "not set" is distinguishable from a default.
import rawChart from './chart-data.json';

/** A translated text column: language suffix to value. */
export type SaTranslatedText = Readonly<Record<string, string>>;

export interface SaCountryBundleRow {
  readonly xmlid: string;
  readonly code: string;
  /** res.country.vat_label, from account_data.xml. */
  readonly vatLabel: SaTranslatedText | null;
}

export interface SaPaperformatBundleRow {
  readonly xmlid: string;
  readonly name: string;
  readonly orientation: string;
  readonly marginBottom: number;
  readonly headerSpacing: number;
  readonly marginTop: number;
  readonly marginLeft: number;
  readonly marginRight: number;
}

export interface SaAccountBundleRow {
  readonly xmlid: string;
  readonly name: SaTranslatedText | null;
  readonly code: string | null;
  readonly accountType: string;
  readonly reconcile: boolean;
  readonly nonTrade: boolean | null;
  /** Null: the CSV leaves the Odoo default (true). */
  readonly active: boolean | null;
  readonly parentXmlid: string | null;
  /** account.account.tax_ids (default taxes), not tax tags. */
  readonly taxXmlids: readonly string[];
  readonly depreciationModelXmlid: string | null;
  readonly description: SaTranslatedText | null;
}

export interface SaTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: SaTranslatedText | null;
  readonly countryXmlid: string | null;
  readonly countryCode: string | null;
}

export interface SaFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly name: SaTranslatedText | null;
  /** Odoo Integer default 0 when the CSV has no sequence. */
  readonly sequence: number;
  readonly autoApply: boolean;
  readonly countryXmlid: string | null;
  readonly countryGroupXmlid: string | null;
}

export interface SaDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number;
  readonly methodPeriod: number;
  readonly methodProgressFactor: string | null;
}

export interface SaRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
  /** Odoo default 100 when the CSV cell is empty. */
  readonly factorPercent: string;
  /** Null: Odoo computes it (_compute_use_in_tax_closing). */
  readonly useInTaxClosing: boolean | null;
}

export interface SaTaxBundleRow {
  readonly xmlid: string;
  readonly name: SaTranslatedText | null;
  readonly typeTaxUse: string;
  readonly amount: string | null;
  readonly amountType: string;
  readonly description: SaTranslatedText | null;
  readonly invoiceLabel: SaTranslatedText | null;
  readonly taxGroupXmlid: string | null;
  readonly taxScope: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  /** Null: the CSV leaves the Odoo default (true). */
  readonly active: boolean | null;
  readonly taxExigibility: string | null;
  readonly priceIncludeOverride: string | null;
  readonly includeBaseAmount: boolean;
  readonly cashBasisTransitionAccountXmlid: string | null;
  readonly isWithholdingTax: boolean;
  readonly invoiceLegalNotes: SaTranslatedText | null;
  readonly repartitionLines: readonly SaRepartitionBundleRow[];
}

export interface SaChartCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly depreciationModels: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
}

export interface SaChartData {
  readonly provenance: Readonly<Record<string, unknown>>;
  readonly counts: SaChartCounts;
  readonly countries: readonly SaCountryBundleRow[];
  readonly paperformats: readonly SaPaperformatBundleRow[];
  readonly accounts: readonly SaAccountBundleRow[];
  readonly taxGroups: readonly SaTaxGroupBundleRow[];
  readonly fiscalPositions: readonly SaFiscalPositionBundleRow[];
  readonly depreciationModels: readonly SaDepreciationModelBundleRow[];
  readonly taxes: readonly SaTaxBundleRow[];
}

export const SA_CHART_DATA: SaChartData = rawChart as unknown as SaChartData;
export const SA_ACCOUNTS: readonly SaAccountBundleRow[] = SA_CHART_DATA.accounts;
export const SA_TAXES: readonly SaTaxBundleRow[] = SA_CHART_DATA.taxes;
export const SA_TAX_GROUPS: readonly SaTaxGroupBundleRow[] = SA_CHART_DATA.taxGroups;
export const SA_FISCAL_POSITIONS: readonly SaFiscalPositionBundleRow[] =
  SA_CHART_DATA.fiscalPositions;
export const SA_DEPRECIATION_MODELS: readonly SaDepreciationModelBundleRow[] =
  SA_CHART_DATA.depreciationModels;
export const SA_PAPERFORMATS: readonly SaPaperformatBundleRow[] = SA_CHART_DATA.paperformats;
export const SA_COUNTRIES: readonly SaCountryBundleRow[] = SA_CHART_DATA.countries;

/** Every tax tag name used by a tax repartition line, sorted and deduplicated. */
export function saTaxTagNames(taxes: readonly SaTaxBundleRow[] = SA_TAXES): readonly string[] {
  const names = new Set<string>();
  for (const tax of taxes) {
    for (const line of tax.repartitionLines) {
      for (const tag of line.tagNames) names.add(tag);
    }
  }
  return [...names].sort();
}

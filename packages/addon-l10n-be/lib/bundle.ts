// Belgium chart data bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources,
// addons/l10n_be/data/template/*.csv. Data lives in bundle.json (generated
// deployment data, not linted source); this file is its typed surface.
// Regenerate with generate/bundle.ts against the pinned commit.
//
// Empty CSV cells are null: the Odoo model default applies (for example an
// account.reconcile boolean defaults to false, a tax amount to 0.0).
import rawBundle from './bundle.json';

/** One translated field: en_US is the base column, fr/nl/de the @-suffixes. */
export interface BeTranslatedText {
  readonly en_US?: string;
  readonly fr?: string;
  readonly nl?: string;
  readonly de?: string;
}

export interface BeAccountBundleRow {
  readonly xmlid: string;
  readonly name: BeTranslatedText;
  readonly code: string | null;
  readonly accountType: string;
  readonly tagXmlids: readonly string[];
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly taxXmlids: readonly string[];
  readonly depreciationModelXmlid: string | null;
  readonly isVehicleAccount: boolean | null;
}

export interface BeTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: BeTranslatedText;
  readonly countryCode: string | null;
  readonly posReceiptLabel: string | null;
}

export interface BeRepartitionBundleRow {
  readonly repartitionType?: string;
  readonly documentType?: string;
  readonly tagNames?: readonly string[];
  readonly accountXmlid?: string | null;
  readonly factorPercent?: string;
}

export interface BeTaxBundleRow {
  readonly xmlid: string;
  readonly sequence: number | null;
  readonly description: BeTranslatedText | null;
  readonly invoiceLabel: string | null;
  readonly name: BeTranslatedText;
  /** Exact CSV decimal text; null for group taxes (Odoo amount default 0.0 applies). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxScope: string | null;
  readonly active: boolean | null;
  readonly priceIncludeOverride: string | null;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly invoiceLegalNotes: string | null;
  readonly ublCiiTaxCategoryCode: string | null;
  readonly ublCiiTaxExemptionReasonCode: string | null;
  readonly repartitionLines: readonly BeRepartitionBundleRow[];
}

export interface BeFiscalPositionMapping {
  readonly srcXmlid: string;
  readonly destXmlid: string;
}

export interface BeFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: BeTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
  readonly active: boolean;
  readonly note: BeTranslatedText | null;
  readonly accountMappings: readonly BeFiscalPositionMapping[];
}

export interface BeDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number;
  readonly methodPeriod: number;
  readonly methodProgressFactor: string | null;
}

export type BeTemplateCode = 'be' | 'be_comp' | 'be_asso';

export interface BeChartBundle {
  readonly accounts: {
    readonly be: readonly BeAccountBundleRow[];
    readonly beComp: readonly BeAccountBundleRow[];
    readonly beAsso: readonly BeAccountBundleRow[];
  };
  readonly taxGroups: readonly BeTaxGroupBundleRow[];
  readonly taxes: readonly BeTaxBundleRow[];
  readonly fiscalPositions: readonly BeFiscalPositionBundleRow[];
  readonly depreciationModels: readonly BeDepreciationModelBundleRow[];
}

const bundle = rawBundle as unknown as BeChartBundle;

export const BE_ACCOUNTS: BeChartBundle['accounts'] = bundle.accounts;
export const BE_TAX_GROUPS: readonly BeTaxGroupBundleRow[] = bundle.taxGroups;
export const BE_TAXES: readonly BeTaxBundleRow[] = bundle.taxes;
export const BE_FISCAL_POSITIONS: readonly BeFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const BE_DEPRECIATION_MODELS: readonly BeDepreciationModelBundleRow[] =
  bundle.depreciationModels;

/**
 * Accounts loaded for one template: a child template loads its parent first
 * (account.chart.template._get_chart_template_data, chart_template.py:855-860),
 * so be_comp/be_asso see the base 'be' rows too, with their own rows overriding
 * a parent row of the same xmlid.
 */
export function beTemplateAccounts(template: BeTemplateCode): readonly BeAccountBundleRow[] {
  if (template === 'be') return BE_ACCOUNTS.be;
  const own = template === 'be_comp' ? BE_ACCOUNTS.beComp : BE_ACCOUNTS.beAsso;
  const byXmlid = new Map<string, BeAccountBundleRow>();
  for (const row of [...BE_ACCOUNTS.be, ...own]) byXmlid.set(row.xmlid, row);
  return [...byXmlid.values()];
}

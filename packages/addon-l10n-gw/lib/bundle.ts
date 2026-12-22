// Guinea-Bissau chart/tax bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_gw/data/template/account.tax.group-gw.csv (4 groups)
//   addons/l10n_gw/data/template/account.tax.group-gw_syscebnl.csv (4 groups)
//   addons/l10n_gw/data/template/account.tax-gw.csv
//     (12 taxes, 48 repartition lines; 12 distinct tag names)
//   addons/l10n_gw/data/template/account.tax-gw_syscebnl.csv
//     (12 taxes, 48 repartition lines; 12 distinct tag names)
//   addons/l10n_gw/data/template/account.fiscal.position-gw.csv (2 positions)
//   addons/l10n_gw/data/template/account.fiscal.position-gw_syscebnl.csv (2 positions)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the generator
// against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** A field of an Odoo record holding its en_US source text and fr translation. */
export interface GwTranslatedText {
  readonly en_US?: string;
  readonly fr_FR?: string;
}

/** One account.tax.group row (account.tax.group CSV). */
export interface GwTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: GwTranslatedText;
}

/**
 * One account.fiscal.position row. `countryRef` is the Odoo xmlid
 * (base.gw) or null when the position has no country (International).
 */
export interface GwFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: GwTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryRef: string | null;
}

/**
 * One account.tax.repartition.line created from a tax CSV row.
 * `factorPercent` is the exact CSV decimal text; null means Odoo's default
 * 100. `accountXmlid` is null when the repartition line posts nowhere.
 */
export interface GwRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly accountXmlid: string | null;
  readonly tagNames: readonly string[];
  readonly factorPercent: string | null;
}

/**
 * One account.tax row after Odoo's _parse_csv folding. `amount` is the exact
 * CSV decimal text (null for group taxes, where Odoo's 0.0 default applies).
 * `amountType` is the CSV value or Odoo's 'percent' default when empty.
 * `active` is the CSV boolean or Odoo's true default.
 */
export interface GwTaxBundleRow {
  readonly xmlid: string;
  readonly name: GwTranslatedText;
  readonly description: GwTranslatedText | null;
  readonly invoiceLabel: GwTranslatedText | null;
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly active: boolean;
  readonly taxGroupXmlid: string | null;
  readonly childrenTaxXmlids: readonly string[];
  /** Taxes this one replaces (`original_tax_ids`). */
  readonly originalTaxXmlids: readonly string[];
  /** Fiscal positions the CSV maps this tax under (`fiscal_position_ids`). */
  readonly fiscalPositionXmlids: readonly string[];
  readonly priceIncludeOverride: string | null;
  readonly includeBaseAmount: boolean;
  readonly repartitionLines: readonly GwRepartitionBundleRow[];
}

/** Everything one chart template's CSV files define. */
export interface GwChartBundle {
  readonly taxGroups: readonly GwTaxGroupBundleRow[];
  readonly fiscalPositions: readonly GwFiscalPositionBundleRow[];
  readonly taxes: readonly GwTaxBundleRow[];
}

/** The two chart templates of the addon: SYSCOHADA (companies) and SYSCEBNL (associations). */
export type GwTemplateId = 'gw' | 'gw_syscebnl';

interface GwRawBundle {
  readonly provenance: { readonly odoo: string; readonly sources: readonly string[] };
  readonly charts: Readonly<Record<GwTemplateId, GwChartBundle>>;
}

const bundle = rawBundle as unknown as GwRawBundle;

export const GW_BUNDLE_PROVENANCE = bundle.provenance;
export const GW_CHART: GwChartBundle = bundle.charts.gw;
export const GW_SYSCEBNL_CHART: GwChartBundle = bundle.charts.gw_syscebnl;
export const GW_CHARTS: Readonly<Record<GwTemplateId, GwChartBundle>> = bundle.charts;

/**
 * Distinct tax tag names produced by a chart's repartition lines, in first
 * appearance order. Odoo maps these names to account.account.tag records
 * (chart_template.py:_deref_account_tags, :1337-1345).
 */
export function gwTaxTagNames(chart: GwChartBundle): readonly string[] {
  return [
    ...new Set(chart.taxes.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames))),
  ];
}

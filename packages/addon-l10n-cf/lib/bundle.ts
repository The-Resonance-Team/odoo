// Central African Republic chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_cf/data/template/account.tax.group-cf.csv (3 groups)
//   addons/l10n_cf/data/template/account.tax-cf.csv
//     (8 taxes, 32 repartition lines counting the inline first line on each tax
//     row plus continuation rows, 10 distinct tag names)
//   addons/l10n_cf/data/template/account.fiscal.position-cf.csv (2 positions)
// and the _cf_syscebnl.csv variants of the same three files (3 groups,
// 8 taxes, 32 repartition lines, 2 positions; the tag names are the same).
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
//
// Odoo applies defaults the CSV leaves empty: amount_type 'percent', amount
// 0.0, factor_percent 100, active True and fiscal-position sequence 0. The
// bundle records the applied value, so a consumer never re-implements those
// defaults.
import rawBundle from './bundle.json';
import { CfDataError } from './errors';

/** Odoo translated text keyed by language code (en_US source, inline fr). */
export interface CfTranslatedText {
  readonly en_US?: string;
  readonly fr?: string;
}

/** The two chart templates of l10n_cf: companies and associations. */
export const CF_CHART_CODES = ['cf', 'cf_syscebnl'] as const;

/** One chart template code. */
export type CfChartCode = (typeof CF_CHART_CODES)[number];

/** The country of both chart templates (base.cf). */
export const CF_COUNTRY_CODE = 'CF';

/** One account.tax.group row. */
export interface CfTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: CfTranslatedText;
}

/** One account.fiscal.position row. */
export interface CfFiscalPositionBundleRow {
  readonly xmlid: string;
  /** Odoo Integer default 0 when the CSV has no sequence. */
  readonly sequence: number;
  readonly name: CfTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  /** base.cf for the domestic position, null for the international one. */
  readonly countryRef: string | null;
  /** Always null in l10n_cf: no position declares a country group. */
  readonly countryGroupXmlid: string | null;
}

/** One repartition line of an account.tax row. */
export interface CfRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo's default 100 when the column is empty. */
  readonly factorPercent: string;
  /** Tag names as written in the CSV (account.account.tag.name). */
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

/** One account.tax row of a Central African Republic chart. */
export interface CfTaxBundleRow {
  readonly xmlid: string;
  readonly name: CfTranslatedText;
  readonly description: CfTranslatedText | null;
  readonly invoiceLabel: CfTranslatedText | null;
  readonly active: boolean;
  /** Exact CSV decimal text; Odoo's default 0.0 when the column is empty. */
  readonly amount: string;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly CfRepartitionBundleRow[];
}

/** Everything one chart template ships: groups, positions, taxes and tags. */
export interface CfChartBundle {
  readonly taxGroups: readonly CfTaxGroupBundleRow[];
  readonly fiscalPositions: readonly CfFiscalPositionBundleRow[];
  readonly taxes: readonly CfTaxBundleRow[];
  /** Distinct repartition tag names of this chart, in first-use order. */
  readonly tagNames: readonly string[];
}

/** Source addon files and pinned commit the data came from. */
export interface CfBundleProvenance {
  readonly addon: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

/** The source data census of one chart, pinned by the tests. */
export interface CfBundleCounts {
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
}

interface CfRawBundle {
  readonly provenance: CfBundleProvenance;
  readonly charts: Readonly<Record<CfChartCode, CfChartBundle>>;
}

const bundle = rawBundle as unknown as CfRawBundle;

/** Source addon files and pinned commit the data came from. */
export const CF_PROVENANCE: CfBundleProvenance = bundle.provenance;

/** Both chart bundles, keyed by template code. */
export const CF_CHART_BUNDLES: Readonly<Record<CfChartCode, CfChartBundle>> = bundle.charts;

/** One chart bundle by template code. */
export function cfChartBundle(code: CfChartCode): CfChartBundle {
  const chart = CF_CHART_BUNDLES[code];
  if (!chart) {
    throw new CfDataError('unknown_chart', 'unknown_chart: ' + String(code));
  }
  return chart;
}

const allTaxes = (): readonly CfTaxBundleRow[] =>
  CF_CHART_CODES.flatMap((code) => cfChartBundle(code).taxes);

const allTaxGroups = (): readonly CfTaxGroupBundleRow[] =>
  CF_CHART_CODES.flatMap((code) => cfChartBundle(code).taxGroups);

const allFiscalPositions = (): readonly CfFiscalPositionBundleRow[] =>
  CF_CHART_CODES.flatMap((code) => cfChartBundle(code).fiscalPositions);

/** One tax by xmlid across both charts; throws when no chart carries it. */
export function cfTax(xmlid: string): CfTaxBundleRow {
  const row = allTaxes().find((candidate) => candidate.xmlid === xmlid);
  if (!row) {
    throw new CfDataError('unknown_tax', 'unknown_tax: ' + xmlid);
  }
  return row;
}

/** One tax group by xmlid across both charts; throws when no chart carries it. */
export function cfTaxGroup(xmlid: string): CfTaxGroupBundleRow {
  const row = allTaxGroups().find((candidate) => candidate.xmlid === xmlid);
  if (!row) {
    throw new CfDataError('unknown_tax_group', 'unknown_tax_group: ' + xmlid);
  }
  return row;
}

/** One fiscal position by xmlid across both charts; throws when no chart carries it. */
export function cfFiscalPosition(xmlid: string): CfFiscalPositionBundleRow {
  const row = allFiscalPositions().find((candidate) => candidate.xmlid === xmlid);
  if (!row) {
    throw new CfDataError('unknown_fiscal_position', 'unknown_fiscal_position: ' + xmlid);
  }
  return row;
}

/**
 * The taxes one fiscal position applies to, in chart and CSV order: a tax
 * declares a position through fiscal_position_ids, the relation Odoo loads as
 * account.tax.fiscal_position_ids.
 */
export function cfTaxesForFiscalPosition(xmlid: string): readonly CfTaxBundleRow[] {
  cfFiscalPosition(xmlid);
  return allTaxes().filter((tax) => tax.fiscalPositionXmlids.includes(xmlid));
}

/** The source data census of one chart. */
export function cfBundleCounts(code: CfChartCode): CfBundleCounts {
  const chart = cfChartBundle(code);
  const tagNames = new Set(
    chart.taxes.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
  );
  return {
    taxGroups: chart.taxGroups.length,
    fiscalPositions: chart.fiscalPositions.length,
    taxes: chart.taxes.length,
    repartitionLines: chart.taxes.reduce((total, tax) => total + tax.repartitionLines.length, 0),
    tagNames: tagNames.size,
    fiscalPositionLinks: chart.taxes.reduce(
      (total, tax) => total + tax.fiscalPositionXmlids.length,
      0,
    ),
    originalTaxLinks: chart.taxes.reduce((total, tax) => total + tax.originalTaxXmlids.length, 0),
  };
}

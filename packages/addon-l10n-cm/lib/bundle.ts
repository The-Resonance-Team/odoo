// Cameroon chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_cm/data/template/account.tax.group-cm.csv (2 groups)
//   addons/l10n_cm/data/template/account.tax-cm.csv
//     (7 taxes, 28 repartition lines counting the inline first line on each tax
//     row plus continuation rows, 6 distinct tag names)
//   addons/l10n_cm/data/template/account.fiscal.position-cm.csv (2 positions)
// and the _cm_syscebnl.csv variants of the same three files (2 groups,
// 7 taxes, 28 repartition lines, 2 positions; the tag names are the same).
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
//
// Odoo applies defaults the CSV leaves empty: amount_type 'percent', amount
// 0.0, factor_percent 100, active True and fiscal-position sequence 0. The
// bundle records the applied value, so a consumer never re-implements those
// defaults.
import rawBundle from './bundle.json';
import { CmDataError } from './errors';

/** Odoo translated text keyed by language code (en_US source, inline fr). */
export interface CmTranslatedText {
  readonly en_US?: string;
  readonly fr?: string;
}

/** The two chart templates of l10n_cm: companies and associations. */
export const CM_CHART_CODES = ['cm', 'cm_syscebnl'] as const;

/** One chart template code. */
export type CmChartCode = (typeof CM_CHART_CODES)[number];

/** One account.tax.group row. */
export interface CmTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: CmTranslatedText;
}

/** One account.fiscal.position row. */
export interface CmFiscalPositionBundleRow {
  readonly xmlid: string;
  /** Odoo Integer default 0 when the CSV has no sequence. */
  readonly sequence: number;
  readonly name: CmTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  /** base.cm for the domestic position, null for the international one. */
  readonly countryRef: string | null;
  /** Always null in l10n_cm: no position declares a country group. */
  readonly countryGroupXmlid: string | null;
}

/** One repartition line of an account.tax row. */
export interface CmRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo's default 100 when the column is empty. */
  readonly factorPercent: string;
  /** Tag names as written in the CSV (account.account.tag.name). */
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

/** One account.tax row of a Cameroon chart. */
export interface CmTaxBundleRow {
  readonly xmlid: string;
  readonly name: CmTranslatedText;
  readonly description: CmTranslatedText | null;
  readonly invoiceLabel: CmTranslatedText | null;
  readonly active: boolean;
  /** Exact CSV decimal text; Odoo's default 0.0 when the column is empty. */
  readonly amount: string;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly CmRepartitionBundleRow[];
}

/** Everything one chart template ships: groups, positions, taxes and tags. */
export interface CmChartBundle {
  readonly taxGroups: readonly CmTaxGroupBundleRow[];
  readonly fiscalPositions: readonly CmFiscalPositionBundleRow[];
  readonly taxes: readonly CmTaxBundleRow[];
  /** Distinct repartition tag names of this chart, in first-use order. */
  readonly tagNames: readonly string[];
}

/** Source addon files and pinned commit the data came from. */
export interface CmBundleProvenance {
  readonly addon: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

/** The source data census of one chart, pinned by the tests. */
export interface CmBundleCounts {
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
}

interface CmRawBundle {
  readonly provenance: CmBundleProvenance;
  readonly charts: Readonly<Record<CmChartCode, CmChartBundle>>;
}

const bundle = rawBundle as unknown as CmRawBundle;

/** The country of both chart templates (base.cm). */
export const CM_COUNTRY_CODE = 'CM';

/** Source addon files and pinned commit the data came from. */
export const CM_PROVENANCE: CmBundleProvenance = bundle.provenance;

/** Both chart bundles, keyed by template code. */
export const CM_CHART_BUNDLES: Readonly<Record<CmChartCode, CmChartBundle>> = bundle.charts;

/** One chart bundle by template code. */
export function cmChartBundle(code: CmChartCode): CmChartBundle {
  const chart = CM_CHART_BUNDLES[code];
  if (!chart) {
    throw new CmDataError('unknown_chart', 'unknown_chart: ' + String(code));
  }
  return chart;
}

const allTaxes = (): readonly CmTaxBundleRow[] =>
  CM_CHART_CODES.flatMap((code) => cmChartBundle(code).taxes);

const allTaxGroups = (): readonly CmTaxGroupBundleRow[] =>
  CM_CHART_CODES.flatMap((code) => cmChartBundle(code).taxGroups);

const allFiscalPositions = (): readonly CmFiscalPositionBundleRow[] =>
  CM_CHART_CODES.flatMap((code) => cmChartBundle(code).fiscalPositions);

/** One tax by xmlid across both charts; throws when no chart carries it. */
export function cmTax(xmlid: string): CmTaxBundleRow {
  const row = allTaxes().find((candidate) => candidate.xmlid === xmlid);
  if (!row) {
    throw new CmDataError('unknown_tax', 'unknown_tax: ' + xmlid);
  }
  return row;
}

/** One tax group by xmlid across both charts; throws when no chart carries it. */
export function cmTaxGroup(xmlid: string): CmTaxGroupBundleRow {
  const row = allTaxGroups().find((candidate) => candidate.xmlid === xmlid);
  if (!row) {
    throw new CmDataError('unknown_tax_group', 'unknown_tax_group: ' + xmlid);
  }
  return row;
}

/** One fiscal position by xmlid across both charts; throws when no chart carries it. */
export function cmFiscalPosition(xmlid: string): CmFiscalPositionBundleRow {
  const row = allFiscalPositions().find((candidate) => candidate.xmlid === xmlid);
  if (!row) {
    throw new CmDataError('unknown_fiscal_position', 'unknown_fiscal_position: ' + xmlid);
  }
  return row;
}

/**
 * The taxes one fiscal position applies to, in chart and CSV order: a tax
 * declares a position through fiscal_position_ids, the relation Odoo loads as
 * account.tax.fiscal_position_ids.
 */
export function cmTaxesForFiscalPosition(xmlid: string): readonly CmTaxBundleRow[] {
  cmFiscalPosition(xmlid);
  return allTaxes().filter((tax) => tax.fiscalPositionXmlids.includes(xmlid));
}

/** The source data census of one chart. */
export function cmBundleCounts(code: CmChartCode): CmBundleCounts {
  const chart = cmChartBundle(code);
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

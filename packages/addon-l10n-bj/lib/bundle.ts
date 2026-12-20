// Benin chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_bj/data/template/account.tax.group-bj.csv (2 groups)
//   addons/l10n_bj/data/template/account.tax.group-bj_syscebnl.csv (2 groups)
//   addons/l10n_bj/data/template/account.tax-bj.csv
//     (10 taxes, 42 repartition lines counting the inline first line on each
//     tax row plus 32 continuation rows)
//   addons/l10n_bj/data/template/account.tax-bj_syscebnl.csv (10 taxes, 42 lines)
//   addons/l10n_bj/data/template/account.fiscal.position-bj.csv (2 positions)
//   addons/l10n_bj/data/template/account.fiscal.position-bj_syscebnl.csv (2 positions)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
//
// Odoo applies defaults the CSV leaves empty: amount_type 'percent', amount
// 0.0, type_tax_use 'sale', factor_percent 100 and fiscal-position sequence 0.
// The bundle records the applied value, so a consumer never re-implements
// those defaults.
import rawBundle from './bundle.json';
import { BjDataError } from './errors';

/** The two l10n_bj chart templates: SYSCOHADA companies and SYSCEBNL associations. */
export type BjChartCode = 'bj' | 'bj_syscebnl';

/** Odoo translated text keyed by language code (en_US source, fr_FR inline). */
export interface BjTranslatedText {
  readonly en_US?: string;
  readonly fr_FR?: string;
}

/** One `account.tax.group` row of a BJ chart. */
export interface BjTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: BjTranslatedText;
  /**
   * Applied country of the group. The CSV has no country_id column;
   * account.tax.group country_id defaults to the company fiscal country
   * (account_tax.py:49-51), which the BJ template sets to base.bj.
   */
  readonly countryCode: string;
}

/** One `account.fiscal.position` row of a BJ chart. */
export interface BjFiscalPositionBundleRow {
  readonly xmlid: string;
  /** Odoo Integer default 0 when the CSV has no sequence. */
  readonly sequence: number;
  readonly name: BjTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  /** BJ for the National position, null for International. */
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
}

/** One repartition line of an `account.tax` row. */
export interface BjRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo's default 100 when the column is empty. */
  readonly factorPercent: string;
  readonly accountXmlid: string | null;
  readonly tagNames: readonly string[];
}

/** One `account.tax` row of a BJ chart. */
export interface BjTaxBundleRow {
  readonly xmlid: string;
  readonly name: BjTranslatedText;
  readonly description: BjTranslatedText | null;
  readonly invoiceLabel: BjTranslatedText | null;
  /** Exact CSV decimal text; Odoo's default 0.0 when the column is empty. */
  readonly amount: string;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly BjRepartitionBundleRow[];
}

/** One chart's template data: tax groups, fiscal positions and taxes. */
export interface BjChartBundle {
  readonly code: BjChartCode;
  readonly taxGroups: readonly BjTaxGroupBundleRow[];
  readonly fiscalPositions: readonly BjFiscalPositionBundleRow[];
  readonly taxes: readonly BjTaxBundleRow[];
}

/** The source data census of one chart, pinned by the tests. */
export interface BjBundleCounts {
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
}

interface BjRawBundle {
  readonly provenance: Readonly<Record<string, unknown>>;
  readonly charts: readonly BjChartBundle[];
  readonly tagNames: readonly string[];
}

const bundle = rawBundle as unknown as BjRawBundle;

/** Source addon files and pinned commit the data came from. */
export const BJ_PROVENANCE = bundle.provenance;

/** Both chart templates in source order (`bj`, then `bj_syscebnl`). */
export const BJ_CHARTS: readonly BjChartBundle[] = bundle.charts;

/** Every distinct repartition tag name used by either chart's taxes. */
export const BJ_TAG_NAMES: readonly string[] = bundle.tagNames;

/** The country of both chart templates (base.bj). */
export const BJ_COUNTRY_CODE = 'BJ';

/** One chart by code; throws when the bundle does not carry it. */
export function bjChart(code: BjChartCode): BjChartBundle {
  const chart = BJ_CHARTS.find((candidate) => candidate.code === code);
  if (!chart) {
    throw new BjDataError('unknown_chart', `unknown_chart: ${code}`);
  }
  return chart;
}

/** The source data census of one chart (bj by default). */
export function bjBundleCounts(chart: BjChartBundle = bjChart('bj')): BjBundleCounts {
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

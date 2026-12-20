// Ivory Coast chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_ci/data/template/account.tax.group-ci.csv (3 groups)
//   addons/l10n_ci/data/template/account.tax.group-ci_syscebnl.csv (3 groups)
//   addons/l10n_ci/data/template/account.tax-ci.csv
//     (13 taxes, 60 repartition lines counting the inline first line on each
//     tax row plus the continuation rows)
//   addons/l10n_ci/data/template/account.tax-ci_syscebnl.csv (13 taxes, 60 lines)
//   addons/l10n_ci/data/template/account.fiscal.position-ci.csv (2 positions)
//   addons/l10n_ci/data/template/account.fiscal.position-ci_syscebnl.csv (2 positions)
// Data lives in bundle.json (generated deployment data, not linted source); this
// file is its typed surface. Regenerate with generate/index.ts against the
// pinned commit and re-verify every count.
//
// Odoo applies defaults the CSV leaves empty: amount_type 'percent', amount 0.0,
// type_tax_use 'sale', factor_percent 100 and fiscal-position sequence 0. The
// bundle records the applied value, so a consumer never re-implements them.
import rawBundle from './bundle.json';
import { CiDataError } from './errors';

/** The two l10n_ci chart templates: SYSCOHADA companies and SYSCEBNL associations. */
export type CiChartCode = 'ci' | 'ci_syscebnl';

/** Odoo translated text keyed by language code (en_US source, fr_FR inline). */
export interface CiTranslatedText {
  readonly en_US?: string;
  readonly fr_FR?: string;
}

/** Source addon files and pinned commit the data came from. */
export interface CiProvenance {
  readonly addon: string;
  readonly odooCommit: string;
  readonly sourceFiles: readonly string[];
}

/** One `account.tax.group` row of a CI chart. */
export interface CiTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: CiTranslatedText;
  /**
   * Applied country of the group. The CSV has no country_id column;
   * account.tax.group country_id defaults to the company fiscal country
   * (account_tax.py:49-51), which both CI templates set to base.ci.
   */
  readonly countryCode: string;
}

/** One `account.fiscal.position` row of a CI chart. */
export interface CiFiscalPositionBundleRow {
  readonly xmlid: string;
  /** Odoo Integer default 0 when the CSV has no sequence. */
  readonly sequence: number;
  readonly name: CiTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  /** CI for the National position, null for International. */
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
}

/** One repartition line of an `account.tax` row. */
export interface CiRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo's default 100 when the column is empty. */
  readonly factorPercent: string;
  readonly accountXmlid: string | null;
  readonly tagNames: readonly string[];
}

/** One `account.tax` row of a CI chart. */
export interface CiTaxBundleRow {
  readonly xmlid: string;
  readonly name: CiTranslatedText;
  readonly description: CiTranslatedText | null;
  readonly invoiceLabel: CiTranslatedText | null;
  /** Exact CSV decimal text; Odoo's default 0.0 when the column is empty. */
  readonly amount: string;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly CiRepartitionBundleRow[];
}

/** One chart's template data: tax groups, fiscal positions and taxes. */
export interface CiChartBundle {
  readonly code: CiChartCode;
  readonly taxGroups: readonly CiTaxGroupBundleRow[];
  readonly fiscalPositions: readonly CiFiscalPositionBundleRow[];
  readonly taxes: readonly CiTaxBundleRow[];
}

/** The source data census of one chart, pinned by the tests. */
export interface CiBundleCounts {
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
}

interface CiRawBundle {
  readonly provenance: CiProvenance;
  readonly charts: readonly CiChartBundle[];
  readonly tagNames: readonly string[];
}

const bundle = rawBundle as unknown as CiRawBundle;

/** Source addon files and pinned commit the data came from. */
export const CI_PROVENANCE: CiProvenance = bundle.provenance;

/** Both chart templates in source order (`ci`, then `ci_syscebnl`). */
export const CI_CHARTS: readonly CiChartBundle[] = bundle.charts;

/** Every distinct repartition tag name used by either chart's taxes. */
export const CI_TAG_NAMES: readonly string[] = bundle.tagNames;

/** The country of both chart templates (base.ci). */
export const CI_COUNTRY_CODE = 'CI';

/** One chart by code; throws when the bundle does not carry it. */
export function ciChart(code: CiChartCode): CiChartBundle {
  const chart = CI_CHARTS.find((candidate) => candidate.code === code);
  if (!chart) {
    throw new CiDataError('unknown_chart', `unknown_chart: ${code}`);
  }
  return chart;
}

/** The source data census of one chart (ci by default). */
export function ciBundleCounts(chart: CiChartBundle = ciChart('ci')): CiBundleCounts {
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

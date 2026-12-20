// Burkina Faso chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_bf/data/template/account.tax.group-bf.csv (3 groups)
//   addons/l10n_bf/data/template/account.tax.group-bf_syscebnl.csv (3 groups)
//   addons/l10n_bf/data/template/account.tax-bf.csv
//     (9 taxes, 38 repartition lines counting the inline first line on each
//     tax row plus 29 continuation rows)
//   addons/l10n_bf/data/template/account.tax-bf_syscebnl.csv (9 taxes, 38 lines)
//   addons/l10n_bf/data/template/account.fiscal.position-bf.csv (2 positions)
//   addons/l10n_bf/data/template/account.fiscal.position-bf_syscebnl.csv (2 positions)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
//
// Odoo applies defaults the CSV leaves empty: amount_type 'percent', amount
// 0.0, factor_percent 100 and fiscal-position sequence 0. The bundle records
// the applied value, so a consumer never re-implements those defaults.
import rawBundle from './bundle.json';
import { BfDataError } from './errors';

/** The two l10n_bf chart templates: SYSCOHADA companies and SYSCEBNL associations. */
export type BfChartCode = 'bf' | 'bf_syscebnl';

/** Odoo translated text keyed by language code (en_US source, fr_FR inline). */
export interface BfTranslatedText {
  readonly en_US?: string;
  readonly fr_FR?: string;
}

/** One `account.tax.group` row of a BF chart. */
export interface BfTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: BfTranslatedText;
  /** Applied country of the group (the chart template's country, base.bf). */
  readonly countryCode: string;
}

/** One `account.fiscal.position` row of a BF chart. */
export interface BfFiscalPositionBundleRow {
  readonly xmlid: string;
  /** Odoo Integer default 0 when the CSV has no sequence. */
  readonly sequence: number;
  readonly name: BfTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  /** BF for the National position, null for International. */
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
}

/** One repartition line of an `account.tax` row. */
export interface BfRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo's default 100 when the column is empty. */
  readonly factorPercent: string;
  readonly accountXmlid: string | null;
  readonly tagNames: readonly string[];
}

/** One `account.tax` row of a BF chart. */
export interface BfTaxBundleRow {
  readonly xmlid: string;
  readonly name: BfTranslatedText;
  readonly description: BfTranslatedText | null;
  readonly invoiceLabel: BfTranslatedText | null;
  /** Exact CSV decimal text; Odoo's default 0.0 when the column is empty. */
  readonly amount: string;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly BfRepartitionBundleRow[];
}

/** One chart's template data: tax groups, fiscal positions and taxes. */
export interface BfChartBundle {
  readonly code: BfChartCode;
  readonly taxGroups: readonly BfTaxGroupBundleRow[];
  readonly fiscalPositions: readonly BfFiscalPositionBundleRow[];
  readonly taxes: readonly BfTaxBundleRow[];
}

/** The source data census of one chart, pinned by the tests. */
export interface BfBundleCounts {
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
}

interface BfRawBundle {
  readonly provenance: Readonly<Record<string, unknown>>;
  readonly charts: readonly BfChartBundle[];
  readonly tagNames: readonly string[];
}

const bundle = rawBundle as unknown as BfRawBundle;

/** Source addon files and pinned commit the data came from. */
export const BF_PROVENANCE = bundle.provenance;

/** Both chart templates in source order (`bf`, then `bf_syscebnl`). */
export const BF_CHARTS: readonly BfChartBundle[] = bundle.charts;

/** Every distinct repartition tag name used by either chart's taxes. */
export const BF_TAG_NAMES: readonly string[] = bundle.tagNames;

/** The country of both chart templates (base.bf). */
export const BF_COUNTRY_CODE = 'BF';

/** One chart by code; throws when the bundle does not carry it. */
export function bfChart(code: BfChartCode): BfChartBundle {
  const chart = BF_CHARTS.find((candidate) => candidate.code === code);
  if (!chart) {
    throw new BfDataError('unknown_chart', `unknown_chart: ${code}`);
  }
  return chart;
}

/** The source data census of one chart (bf by default). */
export function bfBundleCounts(chart: BfChartBundle = bfChart('bf')): BfBundleCounts {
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

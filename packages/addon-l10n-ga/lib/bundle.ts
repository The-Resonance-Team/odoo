// Gabon chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts from the l10n_ga template CSVs:
//   data/template/account.tax-ga.csv (23 taxes: 7 group + 16 percent, 70
//     repartition lines, 49 tag names, 14 child links, 6 original links)
//   data/template/account.tax.group-ga.csv (8 groups)
//   data/template/account.fiscal.position-ga.csv (2 positions)
//   and the same three files for the ga_syscebnl template.
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';
import type { GaChartName, GaTranslatedText } from './types';

export interface GaTaxGroupBundleRow {
  readonly xmlid: string;
  /** The CSV has no country column; the GA company country applies. */
  readonly countryCode: string;
  readonly name: GaTranslatedText;
}

export interface GaFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: GaTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly active: boolean;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
}

export interface GaRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly factorPercent: string;
  /** Null when the CSV does not set it and Odoo's default applies. */
  readonly useInTaxClosing: boolean | null;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface GaTaxBundleRow {
  readonly xmlid: string;
  readonly name: GaTranslatedText;
  readonly description: GaTranslatedText | null;
  readonly invoiceLabel: GaTranslatedText | null;
  /** Null when the CSV does not set it: Odoo's default is active. */
  readonly active: boolean | null;
  /** Null when the CSV does not set it: Odoo's amount default is 0. */
  readonly amount: string | null;
  /** Odoo default 'percent' when the CSV column is empty. */
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly childrenTaxXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  readonly repartitionLines: readonly GaRepartitionBundleRow[];
}

export interface GaChartCounts {
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly groupTaxes: number;
  readonly percentTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly childTaxLinks: number;
  readonly originalTaxLinks: number;
}

export interface GaChartBundle {
  readonly name: GaChartName;
  readonly counts: GaChartCounts;
  readonly taxGroups: readonly GaTaxGroupBundleRow[];
  readonly fiscalPositions: readonly GaFiscalPositionBundleRow[];
  readonly taxes: readonly GaTaxBundleRow[];
}

export interface GaTaxBundle {
  readonly provenance: {
    readonly module: string;
    readonly odooCommit: string;
    readonly sources: readonly string[];
  };
  readonly charts: readonly GaChartBundle[];
}

export const GA_TAX_BUNDLE = rawBundle as unknown as GaTaxBundle;

/** The tax bundle of one chart template; both l10n_ga templates are present. */
export function gaChartBundle(name: GaChartName): GaChartBundle {
  const chart = GA_TAX_BUNDLE.charts.find((candidate) => candidate.name === name);
  if (!chart) throw new Error(`unknown Gabon chart: ${name}`);
  return chart;
}

export function gaTax(chart: GaChartName, xmlid: string): GaTaxBundleRow | undefined {
  return gaChartBundle(chart).taxes.find((tax) => tax.xmlid === xmlid);
}

/** Distinct tax tag names the chart's taxes put on their repartition lines. */
export function gaTaxTagNames(chart: GaChartName): readonly string[] {
  const names = new Set<string>();
  for (const tax of gaChartBundle(chart).taxes) {
    for (const line of tax.repartitionLines) {
      for (const tag of line.tagNames) names.add(tag);
    }
  }
  return [...names];
}

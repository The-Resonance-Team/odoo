// DR Congo chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_cd/data/template/account.tax-cd.csv (13 taxes, 56 repartition
//     lines counting the inline first line on each tax row plus continuation
//     rows; 18 distinct tax tag names)
//   addons/l10n_cd/data/template/account.tax.group-cd.csv (2 tax groups)
//   addons/l10n_cd/data/template/account.fiscal.position-cd.csv (2 positions)
//   addons/l10n_cd/data/template/account.tax-cd_syscebnl.csv (13 taxes, 56
//     repartition lines)
//   addons/l10n_cd/data/template/account.tax.group-cd_syscebnl.csv (2 groups)
//   addons/l10n_cd/data/template/account.fiscal.position-cd_syscebnl.csv
//     (2 positions)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** The two chart templates declared by l10n_cd. */
export type CdChartCode = 'cd' | 'cd_syscebnl';

/** A translatable Odoo text: the en_US source and the generic `fr` locale. */
export interface CdTranslatedText {
  readonly en_US?: string;
  readonly fr?: string;
}

/** `account.tax.group` row. The CSV declares no country; Odoo defaults it at load time. */
export interface CdTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: CdTranslatedText;
}

/** `account.fiscal.position` row. */
export interface CdFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: CdTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  /** `country_id` xmlid, e.g. `base.cd`; null for the International position. */
  readonly countryXmlid: string | null;
  readonly countryGroupXmlid: string | null;
}

/** One `account.tax.repartition.line` of a tax. */
export interface CdRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo's default is 100. */
  readonly factorPercent: string;
  readonly tagNames: readonly string[];
  /** Account xmlid from the parent l10n_syscohada module, not ported here. */
  readonly accountXmlid: string | null;
}

/** `account.tax` row with its repartition lines. */
export interface CdTaxBundleRow {
  readonly xmlid: string;
  readonly name: CdTranslatedText;
  readonly description: CdTranslatedText | null;
  readonly invoiceLabel: CdTranslatedText | null;
  readonly active: boolean;
  /** Exact CSV decimal text; null when the CSV leaves it empty (Odoo default 0.0). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  /** Taxes this tax replaces through a fiscal position (original_tax_ids). */
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly CdRepartitionBundleRow[];
}

/** Everything one chart template contributes through its CSVs. */
export interface CdChartBundle {
  readonly templateCode: CdChartCode;
  /** Chart template this one inherits from (l10n_syscohada). */
  readonly parentTemplate: string;
  readonly taxGroups: readonly CdTaxGroupBundleRow[];
  readonly fiscalPositions: readonly CdFiscalPositionBundleRow[];
  readonly taxes: readonly CdTaxBundleRow[];
}

export interface CdBundleCounts {
  readonly charts: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
}

export interface CdBundleProvenance {
  readonly module: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
  /** Parent module that owns the accounts the taxes post to. */
  readonly externalAccountModule: string;
  readonly externalAccountRefs: readonly string[];
}

export interface CdBundle {
  readonly provenance: CdBundleProvenance;
  readonly counts: CdBundleCounts;
  readonly tagNames: readonly string[];
  readonly charts: Readonly<Record<CdChartCode, CdChartBundle>>;
}

const bundle = rawBundle as unknown as CdBundle;

export const CD_BUNDLE: CdBundle = bundle;
export const CD_CHARTS: Readonly<Record<CdChartCode, CdChartBundle>> = bundle.charts;
export const CD_COUNTS: CdBundleCounts = bundle.counts;
export const CD_TAG_NAMES: readonly string[] = bundle.tagNames;
export const CD_CHART_CODES: readonly CdChartCode[] = ['cd', 'cd_syscebnl'];

export function isCdChartCode(value: string): value is CdChartCode {
  return (CD_CHART_CODES as readonly string[]).includes(value);
}

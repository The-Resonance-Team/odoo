// Congo chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_cg/data/template/account.tax-cg.csv (10 taxes, 32 repartition
//     lines counting the inline first line on each tax row plus continuation
//     rows; 9 distinct tax tag names)
//   addons/l10n_cg/data/template/account.tax.group-cg.csv (4 tax groups)
//   addons/l10n_cg/data/template/account.fiscal.position-cg.csv (2 positions)
//   addons/l10n_cg/data/template/account.tax-cg_syscebnl.csv (10 taxes, 32
//     repartition lines)
//   addons/l10n_cg/data/template/account.tax.group-cg_syscebnl.csv (4 groups)
//   addons/l10n_cg/data/template/account.fiscal.position-cg_syscebnl.csv
//     (2 positions)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** The two chart templates declared by l10n_cg. */
export type CgChartCode = 'cg' | 'cg_syscebnl';

/** A translatable Odoo text: the en_US source and the generic `fr` locale. */
export interface CgTranslatedText {
  readonly en_US?: string;
  readonly fr?: string;
}

/** `account.tax.group` row. The CSV declares no country; Odoo defaults it at load time. */
export interface CgTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: CgTranslatedText;
}

/** `account.fiscal.position` row. */
export interface CgFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: CgTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  /** `country_id` xmlid, e.g. `base.cg`; null for the International position. */
  readonly countryXmlid: string | null;
  readonly countryGroupXmlid: string | null;
}

/** One `account.tax.repartition.line` of a tax. */
export interface CgRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo's default is 100. */
  readonly factorPercent: string;
  readonly tagNames: readonly string[];
  /** Account xmlid from the parent l10n_syscohada module, not ported here. */
  readonly accountXmlid: string | null;
}

/** `account.tax` row with its repartition lines. */
export interface CgTaxBundleRow {
  readonly xmlid: string;
  readonly name: CgTranslatedText;
  readonly description: CgTranslatedText | null;
  readonly invoiceLabel: CgTranslatedText | null;
  readonly active: boolean;
  /** Exact CSV decimal text; null when the CSV leaves it empty (Odoo default 0.0). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  /** Component taxes of a group tax (children_tax_ids). */
  readonly childrenTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  /** Taxes this tax replaces through a fiscal position (original_tax_ids). */
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly CgRepartitionBundleRow[];
}

/** Everything one chart template contributes through its CSVs. */
export interface CgChartBundle {
  readonly templateCode: CgChartCode;
  /** Chart template this one inherits from (l10n_syscohada). */
  readonly parentTemplate: string;
  readonly taxGroups: readonly CgTaxGroupBundleRow[];
  readonly fiscalPositions: readonly CgFiscalPositionBundleRow[];
  readonly taxes: readonly CgTaxBundleRow[];
}

export interface CgBundleCounts {
  readonly charts: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
  readonly childrenTaxLinks: number;
}

export interface CgBundleProvenance {
  readonly module: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
  /** Parent module that owns the accounts the taxes post to. */
  readonly externalAccountModule: string;
  readonly externalAccountRefs: readonly string[];
}

export interface CgBundle {
  readonly provenance: CgBundleProvenance;
  readonly counts: CgBundleCounts;
  readonly tagNames: readonly string[];
  readonly charts: Readonly<Record<CgChartCode, CgChartBundle>>;
}

const bundle = rawBundle as unknown as CgBundle;

export const CG_BUNDLE: CgBundle = bundle;
export const CG_CHARTS: Readonly<Record<CgChartCode, CgChartBundle>> = bundle.charts;
export const CG_COUNTS: CgBundleCounts = bundle.counts;
export const CG_TAG_NAMES: readonly string[] = bundle.tagNames;
export const CG_CHART_CODES: readonly CgChartCode[] = ['cg', 'cg_syscebnl'];

export function isCgChartCode(value: string): value is CgChartCode {
  return (CG_CHART_CODES as readonly string[]).includes(value);
}

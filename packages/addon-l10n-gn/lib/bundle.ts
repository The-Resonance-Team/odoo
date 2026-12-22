// Guinea chart data of l10n_gn (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_gn/data/template/account.tax-gn.csv (7 taxes, 28 repartition lines)
//   addons/l10n_gn/data/template/account.tax-gn_syscebnl.csv (7 taxes, 28 lines)
//   addons/l10n_gn/data/template/account.tax.group-gn{,_syscebnl}.csv (2 groups each)
//   addons/l10n_gn/data/template/account.fiscal.position-gn{,_syscebnl}.csv (2 each)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only with generate/bundle.ts
// against the pinned commit and re-verify every count.
import rawBundle from './bundle.json';

/** The two chart templates l10n_gn defines: companies and associations. */
export type GnTemplateCode = 'gn' | 'gn_syscebnl';

/** A translated label. The English msgid is always present; fr_FR only when the CSV has name@fr. */
export interface GnTranslatedText {
  readonly en_US: string;
  readonly fr_FR?: string;
}

/**
 * One account.tax.group template row. The CSV has no country column: Odoo's
 * _compute_country_id derives it from the company's fiscal country
 * (account_tax.py:48-51), which the GN templates set to base.gn.
 */
export interface GnTaxGroupDefinition {
  readonly xmlid: string;
  readonly name: GnTranslatedText;
  readonly countryCode: string;
}

/**
 * One account.fiscal.position template row. sequence is an Integer (the CSV
 * sets it), active defaults to true when the CSV has no column, countryCode is
 * null when the position is not restricted to a country.
 */
export interface GnFiscalPositionDefinition {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: GnTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly active: boolean;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
}

/**
 * One account.tax.repartition.line of a tax template. factorPercent is Odoo's
 * Float default 100 when the CSV cell is empty (account_tax.py:5220-5224);
 * tagNames are the tax tag names _deref_account_tags resolves
 * (chart_template.py:1337-1344); accountXmlid is a SYSCOHADA/SYSCEBNL account.
 */
export interface GnRepartitionLineDefinition {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly factorPercent: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

/**
 * One account.tax template row. amountType is the CSV cell or Odoo's default
 * 'percent' (account_tax.py:67); originalTaxXmlids are the taxes a fiscal
 * position replaces; fiscalPositionXmlids restrict where the tax applies.
 */
export interface GnTaxDefinition {
  readonly xmlid: string;
  readonly name: GnTranslatedText;
  readonly description: GnTranslatedText | null;
  readonly invoiceLabel: GnTranslatedText | null;
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly GnRepartitionLineDefinition[];
}

/** The chart template rows of one GN chart, keyed by their CSV xmlids. */
export interface GnChartBundle {
  readonly taxGroups: readonly GnTaxGroupDefinition[];
  readonly fiscalPositions: readonly GnFiscalPositionDefinition[];
  readonly taxes: readonly GnTaxDefinition[];
}

/** Row and relation counts asserted by the generator. */
export interface GnChartCounts {
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
}

interface RawBundle {
  readonly counts: Readonly<Record<GnTemplateCode, GnChartCounts>>;
  readonly charts: Readonly<Record<GnTemplateCode, GnChartBundle>>;
}

const bundle = rawBundle as unknown as RawBundle;

/** Odoo country code of the fiscal country both GN charts set (base.gn). */
export const GN_FISCAL_COUNTRY_CODE = 'GN';

/** The chart data of both GN templates (template codes 'gn' and 'gn_syscebnl'). */
export const GN_CHARTS: Readonly<Record<GnTemplateCode, GnChartBundle>> = bundle.charts;

/** Counts per chart, pinned by the generator and re-checked in tests. */
export const GN_COUNTS: Readonly<Record<GnTemplateCode, GnChartCounts>> = bundle.counts;

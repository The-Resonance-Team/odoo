/**
 * Niger chart data as typed deployment data (generated once; never reads
 * odoo-old at runtime).
 *
 * Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
 * addons/l10n_ne/data/template/account.tax.group-ne.csv,
 * account.tax.group-ne_syscebnl.csv, account.fiscal.position-ne.csv,
 * account.fiscal.position-ne_syscebnl.csv, account.tax-ne.csv and
 * account.tax-ne_syscebnl.csv. Data lives in bundle.json (generated
 * deployment data, not linted source); this file is its typed surface.
 * Regenerate only with generate/bundle.ts against the pinned commit.
 */
import rawBundle from './bundle.json';
import type { NeTranslatedText } from './types';

export interface NeTaxGroupRow {
  readonly xmlid: string;
  readonly name: NeTranslatedText;
}

export interface NeFiscalPositionRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: NeTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  /** ISO code of the CSV `country_id` ref (base.ne -> NE); null when unset. */
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
}

export interface NeRepartitionRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo's default 100 when the column is empty. */
  readonly factorPercent: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface NeTaxRow {
  readonly xmlid: string;
  readonly name: NeTranslatedText;
  readonly description: NeTranslatedText | null;
  readonly invoiceLabel: NeTranslatedText | null;
  /** Exact CSV decimal text; null when the column is empty (Odoo default 0.0). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly NeRepartitionRow[];
}

interface NeChartBundle {
  readonly taxGroups: readonly NeTaxGroupRow[];
  readonly fiscalPositions: readonly NeFiscalPositionRow[];
  readonly taxes: readonly NeTaxRow[];
}

interface NeRawBundle {
  readonly tagNames: readonly string[];
  readonly charts: Readonly<Record<'ne' | 'ne_syscebnl', NeChartBundle>>;
}

const bundle = rawBundle as unknown as NeRawBundle;

/** Distinct tax tag names carried by any repartition line of either chart. */
export const NE_TAX_TAG_NAMES: readonly string[] = bundle.tagNames;

/** account.tax.group rows of the SYSCOHADA company chart (ne). */
export const NE_TAX_GROUPS: readonly NeTaxGroupRow[] = bundle.charts.ne.taxGroups;
/** account.fiscal.position rows of the SYSCOHADA company chart (ne). */
export const NE_FISCAL_POSITIONS: readonly NeFiscalPositionRow[] = bundle.charts.ne.fiscalPositions;
/** account.tax rows of the SYSCOHADA company chart (ne). */
export const NE_TAXES: readonly NeTaxRow[] = bundle.charts.ne.taxes;

/** account.tax.group rows of the SYSCEBNL association chart (ne_syscebnl). */
export const NE_SYSCEBNL_TAX_GROUPS: readonly NeTaxGroupRow[] = bundle.charts.ne_syscebnl.taxGroups;
/** account.fiscal.position rows of the SYSCEBNL association chart (ne_syscebnl). */
export const NE_SYSCEBNL_FISCAL_POSITIONS: readonly NeFiscalPositionRow[] =
  bundle.charts.ne_syscebnl.fiscalPositions;
/** account.tax rows of the SYSCEBNL association chart (ne_syscebnl). */
export const NE_SYSCEBNL_TAXES: readonly NeTaxRow[] = bundle.charts.ne_syscebnl.taxes;

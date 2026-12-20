// Equatorial Guinea chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_gq/data/template/account.tax-gq.csv (10 taxes, 40 repartition
//     lines, 12 distinct repartition tag names, 10 tax-to-fiscal-position
//     links, 6 tax-alternative links)
//   addons/l10n_gq/data/template/account.tax.group-gq.csv (4 groups)
//   addons/l10n_gq/data/template/account.fiscal.position-gq.csv (2 positions)
//   and the gq_syscebnl twins of the same three files, with the same counts
//   and the SYSCOHADA-association tax ids (syscebnl_*) and accounts.
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** A translatable CSV/XML value, keyed by Odoo locale. */
export interface GqTranslatedText {
  readonly en_US?: string;
  readonly fr_FR?: string;
  readonly es_ES?: string;
}

export interface GqTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: GqTranslatedText;
  /**
   * Not a CSV column: account.tax.group.country_id is computed from the
   * company's fiscal country (account_tax.py:48-51), which the GQ chart sets
   * to base.gq (template_gq.py:21), so every group belongs to GQ.
   */
  readonly countryCode: string;
}

export interface GqFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: GqTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  /** Null for the International position (no country in the CSV). */
  readonly countryCode: string | null;
}

export interface GqRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo's repartition default is 100. */
  readonly factorPercent: string;
  readonly tagNames: readonly string[];
  /** account.account xmlid of the l10n_syscohada chart, not created here. */
  readonly accountXmlid: string | null;
}

export interface GqTaxBundleRow {
  readonly xmlid: string;
  readonly name: GqTranslatedText;
  readonly description: GqTranslatedText | null;
  readonly invoiceLabel: GqTranslatedText | null;
  /** Exact CSV decimal text (Odoo amount is a Float with 4 decimal digits). */
  readonly amount: string;
  /** 'percent' for every row: empty CSV cells fall back to the field default. */
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  /** Taxes this one replaces when a fiscal position applies (dest = this tax). */
  readonly originalTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  readonly repartitionLines: readonly GqRepartitionBundleRow[];
}

/** One chart template's CSV-loaded data (l10n_gq data/template). */
export interface GqTemplateBundle {
  readonly taxGroups: readonly GqTaxGroupBundleRow[];
  readonly fiscalPositions: readonly GqFiscalPositionBundleRow[];
  readonly taxes: readonly GqTaxBundleRow[];
  /** Distinct tax tag names in first-seen CSV order. */
  readonly tagNames: readonly string[];
}

export interface GqBundleProvenance {
  readonly module: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

export const GQ_TEMPLATE_CODES = ['gq', 'gq_syscebnl'] as const;

/** The two GQ chart templates: companies (SYSCOHADA) and associations (SYSCEBNL). */
export type GqTemplateCode = (typeof GQ_TEMPLATE_CODES)[number];

interface GqBundleData {
  readonly provenance: GqBundleProvenance;
  readonly templates: Readonly<Record<GqTemplateCode, GqTemplateBundle>>;
}

const bundle = rawBundle as unknown as GqBundleData;

export const GQ_PROVENANCE: GqBundleProvenance = bundle.provenance;
export const GQ_BUNDLE: GqTemplateBundle = bundle.templates.gq;
export const GQ_SYSCEBNL_BUNDLE: GqTemplateBundle = bundle.templates.gq_syscebnl;

/** The bundle of one chart template code. */
export function gqTemplateBundle(code: GqTemplateCode): GqTemplateBundle {
  return bundle.templates[code];
}

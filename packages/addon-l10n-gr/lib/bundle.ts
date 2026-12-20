// Greek chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_gr/data/template/account.account-gr.csv (455 accounts)
//   addons/l10n_gr/data/template/account.tax.group-gr.csv (8 groups)
//   addons/l10n_gr/data/template/account.fiscal.position-gr.csv (5 positions)
//   addons/l10n_gr/data/template/account.tax-gr.csv (70 percent taxes,
//     316 repartition lines counting the inline first line on each tax row
//     plus continuation rows)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/**
 * A translated value. Odoo's CSV language suffix is `@el` for these chart
 * files while the report XML uses `@el_GR` (res.lang Greek is `el_GR`), so
 * both keys are kept as the source wrote them.
 */
export interface GrTranslatedText {
  readonly en_US?: string;
  readonly el?: string;
  readonly el_GR?: string;
}

export interface GrAccountBundleRow {
  readonly xmlid: string;
  readonly name: GrTranslatedText;
  readonly code: string;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  /** Account/product tag xmlids; the Greek CSV sets none. */
  readonly tagXmlids: readonly string[];
}

export interface GrTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: GrTranslatedText;
  readonly countryCode: string;
}

export interface GrFiscalPositionBundleRow {
  readonly xmlid: string;
  /** Odoo Integer default 0 when the CSV has no sequence. */
  readonly sequence: number;
  readonly name: GrTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly active: boolean;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
  readonly zipFrom: string | null;
  readonly zipTo: string | null;
}

export interface GrRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Odoo default 100 when the CSV cell is empty. */
  readonly factorPercent: string;
  /** Tax tag names, split on Odoo's TAX_TAG_DELIMITER '||'. */
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface GrTaxBundleRow {
  readonly xmlid: string;
  readonly name: GrTranslatedText;
  readonly description: GrTranslatedText | null;
  readonly invoiceLabel: GrTranslatedText | null;
  readonly taxScope: string | null;
  /**
   * The effective `active` value. The CSV declares `active` twice; Odoo's
   * csv.DictReader keeps the LAST column, and an empty cell means the ORM
   * default true (chart_template.py:_parse_csv).
   */
  readonly active: boolean;
  /** The shadowed FIRST `active` column, kept for audit (equal here for all rows). */
  readonly activeFirstColumn: boolean;
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly sequence: number;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly invoiceLegalNotes: GrTranslatedText | null;
  readonly repartitionLines: readonly GrRepartitionBundleRow[];
}

export interface GrBundleCounts {
  readonly accountRows: number;
  readonly accountTagLinks: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
  readonly inactiveTaxes: number;
  readonly inactiveByFirstColumn: number;
}

interface GrBundle {
  readonly provenance: Readonly<Record<string, unknown>>;
  readonly counts: GrBundleCounts;
  readonly distinctTagNames: readonly string[];
  readonly accounts: readonly GrAccountBundleRow[];
  readonly taxGroups: readonly GrTaxGroupBundleRow[];
  readonly fiscalPositions: readonly GrFiscalPositionBundleRow[];
  readonly taxes: readonly GrTaxBundleRow[];
}

const bundle = rawBundle as unknown as GrBundle;

export const GR_PROVENANCE = bundle.provenance;
export const GR_COUNTS = bundle.counts;
/** Every tax tag name used by a repartition line, sorted. */
export const GR_TAG_NAMES = bundle.distinctTagNames;
export const GR_ACCOUNTS = bundle.accounts;
export const GR_TAX_GROUPS = bundle.taxGroups;
export const GR_FISCAL_POSITIONS = bundle.fiscalPositions;
export const GR_TAXES = bundle.taxes;

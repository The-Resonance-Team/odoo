// Kenya chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_ke/data/template/account.account-ke.csv (128 accounts)
//   addons/l10n_ke/data/template/account.tax.group-ke.csv (5 tax groups)
//   addons/l10n_ke/data/template/account.fiscal.position-ke.csv (2 positions)
//   addons/l10n_ke/data/template/account.tax-ke.csv
//     (29 percent taxes; 116 repartition lines, four per tax: the inline first
//     line on each header row plus three continuation rows)
//   addons/l10n_ke/data/l10n_ke.item.code.csv (343 KRA item codes)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running
// generate/bundle.ts against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface KeTranslatedText {
  readonly en_US?: string;
}

export interface KeAccountBundleRow {
  readonly xmlid: string;
  readonly name: KeTranslatedText;
  readonly code: string;
  readonly accountType: string;
  readonly tagXmlids: readonly string[];
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
}

export interface KeTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: KeTranslatedText;
  readonly countryCode: string | null;
}

export interface KeFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: KeTranslatedText;
  readonly autoApply: boolean;
  readonly countryCode: string | null;
}

export interface KeRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text. */
  readonly factorPercent: string;
  readonly useInTaxClosing: boolean | null;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface KeTaxBundleRow {
  readonly xmlid: string;
  readonly name: KeTranslatedText;
  readonly description: KeTranslatedText | null;
  readonly invoiceLabel: KeTranslatedText | null;
  /** Exact CSV decimal text; Odoo parses it as a float amount. */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxScope: string | null;
  readonly active: boolean;
  readonly taxGroupXmlid: string | null;
  /**
   * Template-local KRA item-code id. The CSV writes the module-qualified
   * l10n_ke.item_code_... because item codes load as regular data.
   */
  readonly l10nKeItemCodeXmlid: string | null;
  readonly priceIncludeOverride: string | null;
  readonly taxExigibility: string | null;
  readonly cashBasisTransitionAccountXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly KeRepartitionBundleRow[];
}

export interface KeItemCodeBundleRow {
  readonly xmlid: string;
  readonly code: string;
  readonly description: string;
  /** Odoo selection value C/E/B/A/D, or null when the CSV cell is empty. */
  readonly taxRate: string | null;
}

export interface KeBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly itemCodes: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly alternativeLinks: number;
  readonly fiscalPositionLinks: number;
}

export interface KeBundleProvenance {
  readonly module: string;
  readonly template: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

interface KeRawBundle {
  readonly provenance: KeBundleProvenance;
  readonly counts: KeBundleCounts;
  readonly accounts: readonly KeAccountBundleRow[];
  readonly taxGroups: readonly KeTaxGroupBundleRow[];
  readonly fiscalPositions: readonly KeFiscalPositionBundleRow[];
  readonly taxes: readonly KeTaxBundleRow[];
  readonly itemCodes: readonly KeItemCodeBundleRow[];
  readonly tagNames: readonly string[];
}

const bundle = rawBundle as unknown as KeRawBundle;

export const KE_PROVENANCE: KeBundleProvenance = bundle.provenance;
export const KE_COUNTS: KeBundleCounts = bundle.counts;
export const KE_ACCOUNTS: readonly KeAccountBundleRow[] = bundle.accounts;
export const KE_TAX_GROUPS: readonly KeTaxGroupBundleRow[] = bundle.taxGroups;
export const KE_FISCAL_POSITIONS: readonly KeFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const KE_TAXES: readonly KeTaxBundleRow[] = bundle.taxes;
export const KE_ITEM_CODES: readonly KeItemCodeBundleRow[] = bundle.itemCodes;
export const KE_TAG_NAMES: readonly string[] = bundle.tagNames;

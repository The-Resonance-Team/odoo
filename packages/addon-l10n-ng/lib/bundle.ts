// Nigeria chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_ng/data/template/account.tax-ng.csv
//     (12 percent taxes, 48 repartition lines: the inline first line on each
//     tax row plus continuation rows; 42 tag references over 12 distinct tag
//     names; 8 fiscal-position links; 1 original-tax link)
//   addons/l10n_ng/data/template/account.tax.group-ng.csv (4 groups)
//   addons/l10n_ng/data/template/account.fiscal.position-ng.csv (2 positions)
// There is no account.account CSV: template_ng.py reuses the generic COA
// (addons/account/data/template/account.account-generic_coa.csv) and prefixes
// its xmlids with l10n_ng_. Data lives in bundle.json (generated deployment
// data, not linted source); this file is its typed surface. Regenerate only by
// re-running the one-off generator against the pinned commit and re-verifying
// every count.
import rawBundle from './bundle.json';

export interface NgTranslatedText {
  readonly en_US?: string;
}

export interface NgTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: NgTranslatedText;
  readonly countryCode: string;
}

export interface NgFiscalPositionBundleRow {
  readonly xmlid: string;
  /** The CSV column is present, so this is the exact value (10, 20). */
  readonly sequence: number;
  readonly name: NgTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryCode: string | null;
}

export interface NgRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Odoo default 100 when the CSV cell is empty (account_tax.py:5220). */
  readonly factorPercent: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface NgTaxBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: NgTranslatedText;
  readonly description: NgTranslatedText | null;
  /** Exact CSV decimal text; null when the cell is empty (Odoo default 0). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly active: boolean;
  readonly taxExigibility: string;
  readonly cashBasisTransitionAccountXmlid: string | null;
  readonly priceIncludeOverride: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly NgRepartitionBundleRow[];
}

export interface NgBundleCounts {
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
}

const bundle = rawBundle as {
  provenance: Record<string, unknown>;
  counts: NgBundleCounts;
  taxGroups: readonly NgTaxGroupBundleRow[];
  fiscalPositions: readonly NgFiscalPositionBundleRow[];
  taxes: readonly NgTaxBundleRow[];
};

export const NG_PROVENANCE = bundle.provenance;
export const NG_COUNTS = bundle.counts;
export const NG_TAX_GROUPS: readonly NgTaxGroupBundleRow[] = bundle.taxGroups;
export const NG_FISCAL_POSITIONS: readonly NgFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const NG_TAXES: readonly NgTaxBundleRow[] = bundle.taxes;

/** Distinct tax-tag names the NG repartition lines reference, in bundle order. */
export const NG_TAG_NAMES: readonly string[] = [
  ...new Set(NG_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames))),
];

/**
 * Distinct account xmlids the NG tax data points at, either from a
 * repartition line or from the cash-basis transition account, in the order they
 * first appear. l10n_ng ships no account CSV, so these resolve against the
 * prefixed generic COA.
 */
export function ngTaxAccountXmlids(): readonly string[] {
  const xmlids = new Set<string>();
  for (const tax of NG_TAXES) {
    if (tax.cashBasisTransitionAccountXmlid) xmlids.add(tax.cashBasisTransitionAccountXmlid);
    for (const line of tax.repartitionLines) {
      if (line.accountXmlid) xmlids.add(line.accountXmlid);
    }
  }
  return [...xmlids];
}

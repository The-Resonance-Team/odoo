// Iraq chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_iq/data/template/account.account-iq.csv (167 accounts:
//     30 iq_group_* parent groups and 137 leaves, every row with a code)
//   addons/l10n_iq/data/template/account.tax.group-iq.csv (6 groups)
//   addons/l10n_iq/data/template/account.tax-iq.csv
//     (5 percent taxes: 3 sale and 2 purchase withholding; 20 repartition
//     lines counting the inline first line on each tax row plus 15
//     continuation rows; no tag column, no children, no originals)
//   addons/l10n_iq/models/template_iq.py (chart defaults, not data rows)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** Translated text: the CSV base column is en_US, name@ar_001 is Arabic. */
export interface IqTranslatedText {
  readonly en_US?: string;
  readonly ar_001?: string;
}

export interface IqAccountBundleRow {
  readonly xmlid: string;
  readonly name: IqTranslatedText;
  /** Raw CSV code; Odoo pads active codes to code_digits when loading. */
  readonly code: string;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly active: boolean | null;
  readonly parentXmlid: string | null;
}

export interface IqTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: IqTranslatedText;
  readonly countryCode: string;
}

export interface IqRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Odoo default 100 when the CSV cell is empty. */
  readonly factorPercent: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface IqTaxBundleRow {
  readonly xmlid: string;
  readonly name: IqTranslatedText;
  readonly description: IqTranslatedText | null;
  readonly invoiceLabel: IqTranslatedText | null;
  /** Exact CSV decimal text; Odoo amount default 0.0 when null. */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly includeBaseAmount: boolean;
  readonly repartitionLines: readonly IqRepartitionBundleRow[];
}

export interface IqBundleCounts {
  readonly accountRows: number;
  readonly accountGroups: number;
  readonly accountLeaves: number;
  readonly taxGroups: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
}

interface IqRawBundle {
  readonly provenance: Record<string, unknown>;
  readonly counts: IqBundleCounts;
  readonly accounts: readonly IqAccountBundleRow[];
  readonly taxGroups: readonly IqTaxGroupBundleRow[];
  readonly taxes: readonly IqTaxBundleRow[];
}

const bundle = rawBundle as unknown as IqRawBundle;

export const IQ_PROVENANCE = bundle.provenance;
export const IQ_COUNTS = bundle.counts;
export const IQ_ACCOUNTS: readonly IqAccountBundleRow[] = bundle.accounts;
export const IQ_TAX_GROUPS: readonly IqTaxGroupBundleRow[] = bundle.taxGroups;
export const IQ_TAXES: readonly IqTaxBundleRow[] = bundle.taxes;

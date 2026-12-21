// Qatar chart deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_qa/data/template/account.account-qa.csv (165 rows: 29
//     inactive group rows + 136 active leaf rows, 158 Arabic names, 5
//     reconcile rows; every leaf hangs off one group row)
// l10n_qa has no tax, tax group, fiscal position or journal template data.
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface QaTranslatedText {
  readonly en_US?: string;
  readonly ar_001?: string;
}

export interface QaAccountBundleRow {
  readonly xmlid: string;
  /** Odoo parent_id, a group row for every leaf. */
  readonly parentXmlid: string | null;
  /** Null: the CSV omits the column, so Odoo's model default (true) applies. */
  readonly active: boolean | null;
  readonly name: QaTranslatedText;
  /**
   * Raw CSV code. Group rows carry ranges ('500600-500649') and are inactive;
   * use qaAccountCode for the code Odoo actually loads.
   */
  readonly code: string;
  readonly accountType: string;
  /** Null: the CSV omits the column, so Odoo's model default (false) applies. */
  readonly reconcile: boolean | null;
}

export interface QaBundleCounts {
  readonly accountRows: number;
  readonly groupRows: number;
  readonly leafRows: number;
  readonly rootRows: number;
  readonly arabicNames: number;
  readonly reconcileTrue: number;
  readonly reconcileFalse: number;
}

const bundle = rawBundle as {
  provenance: Record<string, unknown>;
  counts: QaBundleCounts;
  accounts: readonly QaAccountBundleRow[];
};

export const QA_PROVENANCE = bundle.provenance;
export const QA_COUNTS: QaBundleCounts = bundle.counts;
export const QA_ACCOUNTS: readonly QaAccountBundleRow[] = bundle.accounts;

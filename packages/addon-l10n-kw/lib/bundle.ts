// Kuwait chart deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_kw/data/template/account.account-kw.csv (169 rows: 29 inactive
//     parent groups + 140 active accounts; 6 accounts reconcile; 162 rows carry
//     an Arabic name, the 7 empty translation cells fall back to English)
// The addon has no tax, tax-group, fiscal-position or report data files, so
// there is nothing else to bundle. Data lives in bundle.json (generated
// deployment data, not linted source); this file is its typed surface.
// Regenerate only by re-running the one-off generator against the pinned
// commit and re-verifying every count.
import rawBundle from './bundle.json';

/** A translatable CSV value, keyed by Odoo locale. */
export interface KwTranslatedText {
  readonly en_US: string;
  readonly ar?: string;
}

/** One account.account row of the KW chart template. */
export interface KwAccountBundleRow {
  /** Odoo xmlid without the l10n_kw module prefix. */
  readonly xmlid: string;
  /** Parent group xmlid; null for the top-level groups and two equity accounts. */
  readonly parentXmlid: string | null;
  readonly active: boolean;
  readonly name: KwTranslatedText;
  /** Verbatim CSV text: six digits for accounts, 4-digit or range text for groups. */
  readonly code: string;
  readonly accountType: string;
  /** Null when the CSV cell is empty and the ORM default applies (all groups). */
  readonly reconcile: boolean | null;
}

/** Derived row counts, asserted against the CSV by the generator. */
export interface KwBundleCounts {
  readonly accountRows: number;
  readonly groupRows: number;
  readonly accounts: number;
  readonly reconciledAccounts: number;
}

/** Where the bundle came from. */
export interface KwBundleProvenance {
  readonly module: string;
  readonly template: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

interface KwBundleData {
  readonly provenance: KwBundleProvenance;
  readonly counts: KwBundleCounts;
  readonly accounts: readonly KwAccountBundleRow[];
}

const bundle = rawBundle as unknown as KwBundleData;

export const KW_PROVENANCE: KwBundleProvenance = bundle.provenance;
export const KW_COUNTS: KwBundleCounts = bundle.counts;
export const KW_ACCOUNTS: readonly KwAccountBundleRow[] = bundle.accounts;

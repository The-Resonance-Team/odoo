// OHADA chart bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_syscohada/data/template/account.account-syscohada.csv (1134 accounts)
//   addons/l10n_syscohada/data/template/account.account-syscebnl.csv (453 accounts)
//   addons/l10n_syscohada/data/template/account.account.group-syscebnl.csv (91 groups)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only with generate/bundle.ts
// against the pinned commit and re-verify every count.
import rawBundle from './bundle.json';

/** A translated label. The English msgid is always present; fr_FR only when the CSV has name@fr. */
export interface TranslatedText {
  readonly en_US: string;
  readonly fr_FR?: string;
}

/**
 * One account.account template row. Odoo's _parse_csv keeps the raw code and
 * booleans; reconcile is always present in these CSVs and nonTrade is null when
 * the cell is empty, i.e. the Odoo boolean default (false) applies.
 */
export interface AccountDefinition {
  readonly xmlid: string;
  readonly name: TranslatedText;
  readonly code: string;
  readonly accountType: string;
  readonly reconcile: boolean;
  readonly nonTrade: boolean | null;
}

/** One account.account.group template row; codePrefixEnd is null when the CSV cell is empty. */
export interface AccountGroupDefinition {
  readonly xmlid: string;
  readonly codePrefixStart: string;
  readonly codePrefixEnd: string | null;
  readonly name: TranslatedText;
}

interface RawBundle {
  readonly syscohadaAccounts: readonly AccountDefinition[];
  readonly syscebnlAccounts: readonly AccountDefinition[];
  readonly syscebnlAccountGroups: readonly AccountGroupDefinition[];
}

const bundle = rawBundle as unknown as RawBundle;

/** account.account-syscohada.csv rows, template 'syscohada' (and its children). */
export const SYSCOHADA_ACCOUNTS: readonly AccountDefinition[] = bundle.syscohadaAccounts;

/** account.account-syscebnl.csv rows, template 'syscebnl' (and its children). */
export const SYSCEBNL_ACCOUNTS: readonly AccountDefinition[] = bundle.syscebnlAccounts;

/** account.account.group-syscebnl.csv rows. */
export const SYSCEBNL_ACCOUNT_GROUPS: readonly AccountGroupDefinition[] =
  bundle.syscebnlAccountGroups;

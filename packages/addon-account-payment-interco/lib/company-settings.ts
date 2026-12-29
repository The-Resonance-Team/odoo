// Pure port of the intercompany clearing fields on res.company and
// res.config.settings.
//
// Source: odoo-old/addons/account_payment_interco/models/res_company.py:7-26 and
// models/res_config_settings.py:7-24 (Odoo 20 @ 67611077d3ee). Field storage,
// related wiring and the settings view stay with the caller: this is the field
// metadata and the domains' decisions as data.

export type FieldDomain = readonly (readonly [field: string, operator: string, value: unknown])[];

export interface IntercoCompanyField {
  readonly name: string;
  readonly comodelName: string;
  readonly string: string;
  readonly help: string;
  readonly domain: FieldDomain;
  readonly checkCompany: true;
}

/** `res.company` fields in source order (res_company.py:8-26). */
export const INTERCO_COMPANY_FIELDS: readonly IntercoCompanyField[] = [
  {
    name: 'account_interco_clearing_journal_id',
    comodelName: 'account.journal',
    string: 'Intercompany Clearing Journal',
    help: 'The accounting journal where Intercompany payments will be cleared',
    domain: [['type', '=', 'general']],
    checkCompany: true,
  },
  {
    name: 'account_interco_payable_id',
    comodelName: 'account.account',
    string: 'Intercompany Clearing Payable Account',
    help: 'The account where Intercompany invoice payments will be cleared',
    domain: [
      ['account_type', '=', 'liability_payable'],
      ['reconcile', '=', true],
    ],
    checkCompany: true,
  },
  {
    name: 'account_interco_receivable_id',
    comodelName: 'account.account',
    string: 'Intercompany Clearing Receivable Account',
    help: 'The account where Intercompany credit note payments will be cleared',
    domain: [
      ['account_type', '=', 'asset_receivable'],
      ['reconcile', '=', true],
    ],
    checkCompany: true,
  },
];

/** The journal domain's decision: only general journals are clearing journals. */
export function isValidIntercoClearingJournal(journal: { readonly type: string }): boolean {
  return journal.type === 'general';
}

/**
 * The account domains' decisions: a payable clearing account is a reconcilable
 * liability_payable, a receivable one a reconcilable asset_receivable.
 */
export function isValidIntercoAccount(
  kind: 'payable' | 'receivable',
  account: { readonly accountType: string; readonly reconcile: boolean },
): boolean {
  const expected = kind === 'payable' ? 'liability_payable' : 'asset_receivable';
  return account.accountType === expected && account.reconcile;
}

export interface IntercoSettingField {
  readonly name: string;
  readonly comodelName: string;
  readonly related: string;
  readonly readOnly: false;
  readonly checkCompany: true;
}

/** `res.config.settings` related fields in source order (res_config_settings.py:7-24). */
export const INTERCO_SETTING_FIELDS: readonly IntercoSettingField[] = [
  {
    name: 'account_interco_clearing_journal_id',
    comodelName: 'account.journal',
    related: 'company_id.account_interco_clearing_journal_id',
    readOnly: false,
    checkCompany: true,
  },
  {
    name: 'account_interco_payable_id',
    comodelName: 'account.account',
    related: 'company_id.account_interco_payable_id',
    readOnly: false,
    checkCompany: true,
  },
  {
    name: 'account_interco_receivable_id',
    comodelName: 'account.account',
    related: 'company_id.account_interco_receivable_id',
    readOnly: false,
    checkCompany: true,
  },
];

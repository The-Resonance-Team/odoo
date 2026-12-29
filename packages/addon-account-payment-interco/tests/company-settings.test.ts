import { describe, expect, test } from 'bun:test';

import {
  INTERCO_COMPANY_FIELDS,
  INTERCO_SETTING_FIELDS,
  isValidIntercoAccount,
  isValidIntercoClearingJournal,
} from '@odoo/addon-account-payment-interco';

// Source: odoo-old/addons/account_payment_interco/models/res_company.py:8-26
// and res_config_settings.py:7-24 (Odoo 20 @ 67611077d3ee).

describe('res.company intercompany clearing fields (res_company.py:8-26)', () => {
  test('three fields in source order', () => {
    expect(INTERCO_COMPANY_FIELDS.map((field) => field.name)).toEqual([
      'account_interco_clearing_journal_id',
      'account_interco_payable_id',
      'account_interco_receivable_id',
    ]);
  });

  test('the journal targets a general journal', () => {
    const [journal] = INTERCO_COMPANY_FIELDS;
    expect(journal.comodelName).toBe('account.journal');
    expect(journal.domain).toEqual([['type', '=', 'general']]);
    expect(journal.checkCompany).toBe(true);
  });

  test('the payable account is a reconcilable liability_payable', () => {
    expect(INTERCO_COMPANY_FIELDS[1].domain).toEqual([
      ['account_type', '=', 'liability_payable'],
      ['reconcile', '=', true],
    ]);
  });

  test('the receivable account is a reconcilable asset_receivable', () => {
    expect(INTERCO_COMPANY_FIELDS[2].domain).toEqual([
      ['account_type', '=', 'asset_receivable'],
      ['reconcile', '=', true],
    ]);
  });

  test('labels and help text are the source strings', () => {
    expect(INTERCO_COMPANY_FIELDS.map((field) => field.string)).toEqual([
      'Intercompany Clearing Journal',
      'Intercompany Clearing Payable Account',
      'Intercompany Clearing Receivable Account',
    ]);
    expect(INTERCO_COMPANY_FIELDS[0].help).toBe(
      'The accounting journal where Intercompany payments will be cleared',
    );
  });
});

describe('field domain decisions', () => {
  test('only general journals are clearing journals', () => {
    expect(isValidIntercoClearingJournal({ type: 'general' })).toBe(true);
    expect(isValidIntercoClearingJournal({ type: 'bank' })).toBe(false);
    expect(isValidIntercoClearingJournal({ type: 'sale' })).toBe(false);
  });

  test('a payable account must be reconcilable and liability_payable', () => {
    expect(
      isValidIntercoAccount('payable', { accountType: 'liability_payable', reconcile: true }),
    ).toBe(true);
    expect(
      isValidIntercoAccount('payable', { accountType: 'liability_payable', reconcile: false }),
    ).toBe(false);
    expect(
      isValidIntercoAccount('payable', { accountType: 'asset_receivable', reconcile: true }),
    ).toBe(false);
  });

  test('a receivable account must be reconcilable and asset_receivable', () => {
    expect(
      isValidIntercoAccount('receivable', { accountType: 'asset_receivable', reconcile: true }),
    ).toBe(true);
    expect(
      isValidIntercoAccount('receivable', { accountType: 'asset_receivable', reconcile: false }),
    ).toBe(false);
  });
});

describe('res.config.settings related fields (res_config_settings.py:7-24)', () => {
  test('three editable related fields in source order', () => {
    expect(INTERCO_SETTING_FIELDS).toEqual([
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
    ]);
  });
});

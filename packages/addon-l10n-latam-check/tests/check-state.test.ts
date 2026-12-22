import { describe, expect, test } from 'bun:test';

import {
  checkUnlinkError,
  cleanIssuerVat,
  computeBankAccountId,
  computeIssueState,
  computeIssuerVat,
  formatCheckNumber,
  minimumCheckAmountError,
  prepareVoidMoveVals,
} from '../index';

// Odoo 20 source: odoo-old/addons/l10n_latam_check/models/l10n_latam_check.py:83-214
// and wizard/l10n_latam_payment_register_check.py:27-52.
// Odoo tests: tests/test_own_checks.py (handed then voided issue state,
// amount 50 from two 25 checks).

describe('_onchange_name', () => {
  test('pads to eight characters', () => {
    expect(formatCheckNumber('1')).toBe('00000001');
    expect(formatCheckNumber('00000001')).toBe('00000001');
    expect(formatCheckNumber('123456789')).toBe('123456789');
  });

  test('zfill keeps a sign in front', () => {
    expect(formatCheckNumber('-123')).toBe('-0000123');
    expect(formatCheckNumber('+123')).toBe('+0000123');
  });

  test('an empty name is left alone', () => {
    expect(formatCheckNumber('')).toBe('');
    expect(formatCheckNumber(null)).toBeNull();
  });

  test('non-digits are padded like Python', () => {
    expect(formatCheckNumber('abc')).toBe('00000abc');
  });
});

describe('_compute_issue_state', () => {
  const base = {
    paymentMethodCode: 'own_checks',
    hasOutstandingLine: true,
    amount: 50,
    outstandingAmountResidual: 0,
    matchedDebitMoveLineAccountTypes: [] as string[],
  };

  test('without an outstanding line or for another method there is no state', () => {
    expect(computeIssueState({ ...base, hasOutstandingLine: false })).toBeNull();
    expect(computeIssueState({ ...base, paymentMethodCode: 'new_third_party_checks' })).toBeNull();
  });

  test('an outstanding residual keeps the check handed', () => {
    expect(computeIssueState({ ...base, outstandingAmountResidual: 10 })).toBe('handed');
  });

  test('a fully reconciled line touched with a receivable is voided', () => {
    expect(
      computeIssueState({
        ...base,
        matchedDebitMoveLineAccountTypes: ['asset_current', 'asset_receivable'],
      }),
    ).toBe('voided');
  });

  test('a fully reconciled line touched with a payable is voided', () => {
    expect(
      computeIssueState({ ...base, matchedDebitMoveLineAccountTypes: ['liability_payable'] }),
    ).toBe('voided');
  });

  test('a fully reconciled line without partner account is debited', () => {
    expect(
      computeIssueState({ ...base, matchedDebitMoveLineAccountTypes: ['asset_current'] }),
    ).toBe('debited');
  });

  test('a zero amount is never debited', () => {
    expect(computeIssueState({ ...base, amount: 0 })).toBe('handed');
  });
});

describe('bank account and issuer VAT computes', () => {
  test('only new third party checks take the partner first bank account', () => {
    expect(computeBankAccountId('new_third_party_checks', [5n, 6n])).toBe(5n);
    expect(computeBankAccountId('new_third_party_checks', [])).toBeNull();
    expect(computeBankAccountId('own_checks', [5n])).toBeNull();
  });

  test('only new third party checks take the partner VAT', () => {
    expect(computeIssuerVat('new_third_party_checks', '30714295698')).toBe('30714295698');
    expect(computeIssuerVat('new_third_party_checks', null)).toBeNull();
    expect(computeIssuerVat('own_checks', '30714295698')).toBeNull();
  });
});

describe('_constrains_min_amount and _unlink_if_payment_is_draft', () => {
  test('the amount must be greater than zero', () => {
    expect(minimumCheckAmountError(0)).toBe('The amount of the check must be greater than 0');
    expect(minimumCheckAmountError(-5)).toBe('The amount of the check must be greater than 0');
    expect(minimumCheckAmountError(0.01)).toBeNull();
  });

  test('a check of a non-draft payment cannot be deleted', () => {
    expect(checkUnlinkError(['draft', 'draft'])).toBeNull();
    expect(checkUnlinkError(['draft', 'paid'])).toBe(
      "Can't delete a check if payment is In Process!",
    );
  });
});

describe('_clean_issuer_vat', () => {
  test('compacts only when a VAT, a country and a compacter are present', () => {
    const compact = (vat: string) => vat.replace(/[^0-9]/g, '');
    expect(cleanIssuerVat({ issuerVat: '30-71429569-8', companyCountryCode: 'AR', compact })).toBe(
      '30714295698',
    );
    expect(cleanIssuerVat({ issuerVat: '30-71429569-8', companyCountryCode: null, compact })).toBe(
      '30-71429569-8',
    );
    expect(
      cleanIssuerVat({ issuerVat: '30-71429569-8', companyCountryCode: 'AR', compact: null }),
    ).toBe('30-71429569-8');
    expect(cleanIssuerVat({ issuerVat: null, companyCountryCode: 'AR', compact })).toBeNull();
  });
});

describe('_prepare_void_move_vals', () => {
  test('reverses the outstanding line on the payment destination account', () => {
    const values = prepareVoidMoveVals({
      outstandingLine: {
        name: 'CHK/0001',
        dateMaturity: '2023-12-01',
        amountCurrency: 100,
        currencyId: 2n,
        debit: 100,
        credit: 5,
        partnerId: 7n,
        accountId: 5n,
        moveJournalId: 3n,
      },
      paymentDestinationAccountId: 9n,
    });
    expect(values.ref).toBe('Void check');
    expect(values.journalId).toBe(3n);
    expect(values.lineValues).toEqual([
      {
        name: 'Void check CHK/0001',
        dateMaturity: '2023-12-01',
        amountCurrency: 100,
        currencyId: 2n,
        debit: 100,
        credit: 5,
        partnerId: 7n,
        accountId: 9n,
      },
      {
        name: 'Void check CHK/0001',
        dateMaturity: '2023-12-01',
        amountCurrency: -100,
        currencyId: 2n,
        debit: -100,
        credit: -5,
        partnerId: 7n,
        accountId: 5n,
      },
    ]);
  });

  test('renders a missing name like Python %s', () => {
    const values = prepareVoidMoveVals({
      outstandingLine: {
        name: null,
        dateMaturity: null,
        amountCurrency: 0,
        currencyId: null,
        debit: 0,
        credit: 0,
        partnerId: null,
        accountId: null,
        moveJournalId: null,
      },
      paymentDestinationAccountId: null,
    });
    expect(values.lineValues[0].name).toBe('Void check False');
  });
});

import { describe, expect, test } from 'bun:test';

import {
  checkPartnerBankTrust,
  computeAvailablePartnerBankIds,
  computePartnerBankId,
  computeShowRequirePartnerBank,
} from '../index';

// Odoo 20 source: odoo-old/addons/account/wizard/account_payment_register.py.

describe('computeAvailablePartnerBankIds (:261-272, :547-554)', () => {
  test('inbound offers the journal bank account', () => {
    expect(
      computeAvailablePartnerBankIds({
        canEditWizard: true,
        paymentType: 'inbound',
        journalBankAccountId: 11n,
        partnerBankAccounts: [],
        companyId: 1n,
      }),
    ).toEqual([11n]);
  });

  test('outbound offers the partner banks of the company or shared ones', () => {
    expect(
      computeAvailablePartnerBankIds({
        canEditWizard: true,
        paymentType: 'outbound',
        journalBankAccountId: null,
        partnerBankAccounts: [
          { id: 1n, companyId: null },
          { id: 2n, companyId: 1n },
          { id: 3n, companyId: 2n },
        ],
        companyId: 1n,
      }),
    ).toEqual([1n, 2n]);
  });

  test('a non-editable wizard assigns None', () => {
    expect(
      computeAvailablePartnerBankIds({
        canEditWizard: false,
        paymentType: 'inbound',
        journalBankAccountId: 11n,
        partnerBankAccounts: [],
        companyId: 1n,
      }),
    ).toBeNull();
  });
});

describe('computePartnerBankId (:556-567)', () => {
  test('keeps the batch account when available, else takes the first', () => {
    expect(
      computePartnerBankId({
        canEditWizard: true,
        batchPartnerBankId: 2n,
        availablePartnerBankIds: [1n, 2n],
      }),
    ).toBe(2n);
    expect(
      computePartnerBankId({
        canEditWizard: true,
        batchPartnerBankId: 3n,
        availablePartnerBankIds: [1n, 2n],
      }),
    ).toBe(1n);
    expect(
      computePartnerBankId({
        canEditWizard: true,
        batchPartnerBankId: null,
        availablePartnerBankIds: [],
      }),
    ).toBeNull();
  });

  test('a non-editable wizard assigns None', () => {
    expect(
      computePartnerBankId({
        canEditWizard: false,
        batchPartnerBankId: 2n,
        availablePartnerBankIds: [2n],
      }),
    ).toBeNull();
  });
});

describe('computeShowRequirePartnerBank (:604-613)', () => {
  const codes = {
    usingBankAccountCodes: ['manual', 'check_printing'],
    needingBankAccountCodes: ['manual'],
  };

  test('a cash journal never shows the field but can require it', () => {
    expect(
      computeShowRequirePartnerBank({
        journalType: 'cash',
        paymentMethodCode: 'manual',
        ...codes,
      }),
    ).toEqual({ show: false, require: true });
  });

  test('bank journals show methods using an account and require those needing one', () => {
    expect(
      computeShowRequirePartnerBank({
        journalType: 'bank',
        paymentMethodCode: 'check_printing',
        ...codes,
      }),
    ).toEqual({ show: true, require: false });
    expect(
      computeShowRequirePartnerBank({
        journalType: 'bank',
        paymentMethodCode: 'other',
        ...codes,
      }),
    ).toEqual({ show: false, require: false });
    expect(
      computeShowRequirePartnerBank({
        journalType: 'bank',
        paymentMethodCode: null,
        ...codes,
      }),
    ).toEqual({ show: false, require: false });
  });
});

describe('checkPartnerBankTrust (:417-446)', () => {
  const batches = [
    { partnerIds: [1n], lineIds: [10n, 11n], batchAccount: null },
    { partnerIds: [2n, 3n], lineIds: [12n], batchAccount: { id: 5n, allowOutPayment: false } },
  ];

  test('nothing is validated when the method does not require an account', () => {
    expect(
      checkPartnerBankTrust({
        requirePartnerBankAccount: false,
        groupPayment: false,
        selectedPartnerBank: null,
        batches,
        totalLineIds: [10n, 11n, 12n],
      }),
    ).toEqual({
      totalPaymentCount: 3,
      untrustedPaymentCount: 0,
      untrustedBankIds: [],
      missingAccountPartnerIds: [],
    });
  });

  test('missing accounts report their partners, untrusted ones count per line', () => {
    expect(
      checkPartnerBankTrust({
        requirePartnerBankAccount: true,
        groupPayment: false,
        selectedPartnerBank: null,
        batches,
        totalLineIds: [10n, 12n],
      }),
    ).toEqual({
      totalPaymentCount: 2,
      untrustedPaymentCount: 1,
      untrustedBankIds: [5n],
      missingAccountPartnerIds: [1n],
    });
  });

  test('grouped payments count one per batch and the selected account wins', () => {
    expect(
      checkPartnerBankTrust({
        requirePartnerBankAccount: true,
        groupPayment: true,
        selectedPartnerBank: { id: 6n, allowOutPayment: false },
        batches,
        totalLineIds: [10n, 11n, 12n],
      }),
    ).toEqual({
      totalPaymentCount: 2,
      untrustedPaymentCount: 2,
      untrustedBankIds: [6n],
      missingAccountPartnerIds: [],
    });
  });
});

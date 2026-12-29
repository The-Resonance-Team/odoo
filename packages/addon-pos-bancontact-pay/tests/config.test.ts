import { describe, expect, test } from 'bun:test';

import {
  checkBancontactStickerConfigAssignment,
  checkCompanyCurrencyForBancontact,
  checkJournalCurrencyForBancontact,
  getAdditionalPaymentFields,
} from '../index';

describe('pos config/journal/company bancontact constraints (Odoo models)', () => {
  test('config rejects sticker method assigned to another config', () => {
    const methods = new Map([
      [
        1,
        {
          id: 1,
          name: 'Sticker',
          paymentProvider: 'bancontact_pay',
          bancontactUsage: 'sticker',
          configIds: [10, 11],
        },
      ],
      [
        2,
        {
          id: 2,
          name: 'Display',
          paymentProvider: 'bancontact_pay',
          bancontactUsage: 'display',
          configIds: [10, 11],
        },
      ],
    ]);
    expect(
      checkBancontactStickerConfigAssignment({ id: 10, name: 'A', paymentMethodIds: [1] }, methods),
    ).toBe(
      "The Bancontact sticker payment method 'Sticker' is already assigned to another POS configuration (11).\nA sticker can only be linked to one POS configuration at a time.",
    );
    expect(
      checkBancontactStickerConfigAssignment({ id: 10, name: 'A', paymentMethodIds: [2] }, methods),
    ).toBeNull();
  });

  test('journal currency constraint', () => {
    expect(
      checkJournalCurrencyForBancontact({
        name: 'J',
        currencyName: 'EUR',
        companyCurrencyName: 'USD',
        posPaymentMethods: [{ paymentProvider: 'bancontact_pay' }],
      }),
    ).toBeNull();

    expect(
      checkJournalCurrencyForBancontact({
        name: 'J',
        currencyName: 'USD',
        companyCurrencyName: 'USD',
        posPaymentMethods: [{ paymentProvider: 'cash' }],
      }),
    ).toBeNull();

    const msg = checkJournalCurrencyForBancontact({
      name: 'Bancontact Journal',
      currencyName: 'USD',
      companyCurrencyName: 'USD',
      posPaymentMethods: [{ paymentProvider: 'bancontact_pay' }],
    });
    expect(msg).toContain(
      "The journal 'Bancontact Journal' is used by a Bancontact Pay payment method.",
    );
    expect(msg).toContain('Supported currencies: EUR.');
  });

  test('company currency constraint', () => {
    expect(
      checkCompanyCurrencyForBancontact({
        currencyName: 'EUR',
        bancontactMethodsUsingJournalWithoutCurrency: 1,
      }),
    ).toBeNull();
    expect(
      checkCompanyCurrencyForBancontact({
        currencyName: 'USD',
        bancontactMethodsUsingJournalWithoutCurrency: 0,
      }),
    ).toBeNull();
    expect(
      checkCompanyCurrencyForBancontact({
        currencyName: 'USD',
        bancontactMethodsUsingJournalWithoutCurrency: 2,
      }),
    ).toContain(
      "A Bancontact Pay payment method is linked to a journal that uses the company's default currency.",
    );
  });

  test('pos.payment extra fields', () => {
    expect(getAdditionalPaymentFields(['amount'])).toEqual(['amount', 'bancontact_id']);
  });
});

import { describe, expect, test } from 'bun:test';

import {
  shouldDisableInvoicePdf,
  shouldDownloadInvoice,
  simplifiedInvoiceValidationPlan,
  skipAutomaticInvoicing,
  type SimplifiedInvoiceValidationInput,
} from '@odoo/addon-l10n-es-pos';

describe('skipAutomaticInvoicing (order_payment_validation.js:64-74)', () => {
  const base = { isSpanish: true, isSettlingAccount: true, lineCount: 0, toInvoice: false };

  test('settling an account with an empty, uninvoiced order skips the branch', () => {
    expect(skipAutomaticInvoicing(base)).toBe(true);
  });

  test('each condition is required', () => {
    expect(skipAutomaticInvoicing({ ...base, isSpanish: false })).toBe(false);
    expect(skipAutomaticInvoicing({ ...base, isSettlingAccount: false })).toBe(false);
    expect(skipAutomaticInvoicing({ ...base, lineCount: 1 })).toBe(false);
    expect(skipAutomaticInvoicing({ ...base, toInvoice: true })).toBe(false);
  });
});

describe('shouldDownloadInvoice (order_payment_validation.js:7-11)', () => {
  test('a Spanish simplified invoice is not downloaded', () => {
    expect(shouldDownloadInvoice({ isSpanish: true, isSimplified: true, canInvoice: true })).toBe(
      false,
    );
  });

  test('a Spanish regular invoice is downloaded even when canInvoice is false', () => {
    expect(shouldDownloadInvoice({ isSpanish: true, isSimplified: false, canInvoice: false })).toBe(
      true,
    );
  });

  test('another POS keeps the canInvoice guard', () => {
    expect(shouldDownloadInvoice({ isSpanish: false, isSimplified: false, canInvoice: true })).toBe(
      true,
    );
    expect(
      shouldDownloadInvoice({ isSpanish: false, isSimplified: false, canInvoice: false }),
    ).toBe(false);
  });
});

describe('shouldDisableInvoicePdf (pos_store.js:5-16)', () => {
  test('no order requires invoice printing', () => {
    expect(
      shouldDisableInvoicePdf(true, [
        { toInvoice: false, isSimplified: true },
        { toInvoice: false, isSimplified: true },
      ]),
    ).toBe(true);
  });

  test('every order being simplified and uninvoiced also holds for an empty batch', () => {
    expect(shouldDisableInvoicePdf(true, [])).toBe(true);
  });

  test('one invoiced order keeps the PDF', () => {
    expect(
      shouldDisableInvoicePdf(true, [
        { toInvoice: false, isSimplified: true },
        { toInvoice: true, isSimplified: true },
      ]),
    ).toBe(false);
  });

  test('one non-simplified order keeps the PDF', () => {
    expect(shouldDisableInvoicePdf(true, [{ toInvoice: false, isSimplified: false }])).toBe(false);
  });

  test('a non-Spanish POS keeps the PDF', () => {
    expect(shouldDisableInvoicePdf(false, [])).toBe(false);
  });
});

function validationInput(
  overrides: Partial<SimplifiedInvoiceValidationInput> = {},
): SimplifiedInvoiceValidationInput {
  return {
    isSpanish: true,
    isSettlingAccount: false,
    lineCount: 1,
    toInvoice: false,
    isSimplifiedInvoice: false,
    canBeSimplifiedInvoiced: true,
    hasSimplifiedInvoiceJournal: true,
    hasPayLaterPayment: false,
    hasPartner: false,
    orderPricelistId: 11n,
    configPricelistId: 22n,
    orderFiscalPositionId: 33n,
    configDefaultFiscalPositionId: 44n,
    ...overrides,
  };
}

describe('simplifiedInvoiceValidationPlan (order_payment_validation.js:21-62)', () => {
  test('a non-Spanish POS leaves the order untouched', () => {
    expect(
      simplifiedInvoiceValidationPlan(
        validationInput({ isSpanish: false, toInvoice: true, isSimplifiedInvoice: true }),
      ),
    ).toEqual({
      applies: false,
      isSimplifiedInvoice: true,
      toInvoice: true,
      amountTooLarge: false,
      needsCustomer: false,
      assignSimplifiedPartner: false,
      restorePricelistId: null,
      restoreFiscalPositionId: null,
    });
  });

  test('settling an empty account skips the branch', () => {
    const plan = simplifiedInvoiceValidationPlan(
      validationInput({ isSettlingAccount: true, lineCount: 0 }),
    );
    expect(plan.applies).toBe(false);
    expect(plan.isSimplifiedInvoice).toBe(false);
    expect(plan.toInvoice).toBe(false);
    expect(plan.amountTooLarge).toBe(false);
  });

  test('a simplifiable order without the simplified journal stays uninvoiced', () => {
    const plan = simplifiedInvoiceValidationPlan(
      validationInput({ hasSimplifiedInvoiceJournal: false }),
    );
    expect(plan).toMatchObject({
      applies: true,
      isSimplifiedInvoice: true,
      toInvoice: false,
      amountTooLarge: false,
      needsCustomer: false,
      assignSimplifiedPartner: false,
    });
  });

  test('a pay-later payment without a partner requires a customer and stops', () => {
    const plan = simplifiedInvoiceValidationPlan(
      validationInput({ hasPayLaterPayment: true, hasPartner: false }),
    );
    expect(plan).toMatchObject({
      applies: true,
      isSimplifiedInvoice: true,
      toInvoice: true,
      needsCustomer: true,
      assignSimplifiedPartner: false,
    });
  });

  test('the simplified partner is assigned and the manual pricelist and fiscal position restored', () => {
    const plan = simplifiedInvoiceValidationPlan(validationInput());
    expect(plan).toMatchObject({
      applies: true,
      isSimplifiedInvoice: true,
      toInvoice: true,
      needsCustomer: false,
      assignSimplifiedPartner: true,
      restorePricelistId: 11n,
      restoreFiscalPositionId: 33n,
    });
  });

  test('nothing is restored when the order already uses the config values', () => {
    const plan = simplifiedInvoiceValidationPlan(
      validationInput({
        orderPricelistId: 22n,
        orderFiscalPositionId: 44n,
      }),
    );
    expect(plan.assignSimplifiedPartner).toBe(true);
    expect(plan.restorePricelistId).toBeNull();
    expect(plan.restoreFiscalPositionId).toBeNull();
  });

  test('an existing partner means nothing to assign or restore', () => {
    const plan = simplifiedInvoiceValidationPlan(
      validationInput({ hasPartner: true, hasPayLaterPayment: true }),
    );
    expect(plan.needsCustomer).toBe(false);
    expect(plan.assignSimplifiedPartner).toBe(false);
    expect(plan.restorePricelistId).toBeNull();
  });

  test('an over-limit order that is not invoiced shows the alert and stops', () => {
    const plan = simplifiedInvoiceValidationPlan(
      validationInput({ canBeSimplifiedInvoiced: false }),
    );
    expect(plan).toMatchObject({
      applies: true,
      isSimplifiedInvoice: false,
      toInvoice: false,
      amountTooLarge: true,
      needsCustomer: false,
      assignSimplifiedPartner: false,
    });
  });

  test('an over-limit order that is already invoiced passes on', () => {
    const plan = simplifiedInvoiceValidationPlan(
      validationInput({ canBeSimplifiedInvoiced: false, toInvoice: true }),
    );
    expect(plan).toMatchObject({
      applies: true,
      isSimplifiedInvoice: false,
      toInvoice: true,
      amountTooLarge: false,
      assignSimplifiedPartner: false,
    });
  });

  test('an invoiced order is never marked simplified', () => {
    const plan = simplifiedInvoiceValidationPlan(validationInput({ toInvoice: true }));
    expect(plan).toMatchObject({
      applies: true,
      isSimplifiedInvoice: false,
      toInvoice: true,
      amountTooLarge: false,
    });
  });

  test('the branch overwrites a previous simplified flag', () => {
    const plan = simplifiedInvoiceValidationPlan(
      validationInput({ isSimplifiedInvoice: true, canBeSimplifiedInvoiced: false }),
    );
    expect(plan.isSimplifiedInvoice).toBe(false);
    expect(plan.amountTooLarge).toBe(true);
  });
});

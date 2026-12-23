import { describe, expect, test } from 'bun:test';

import {
  initialToInvoice,
  isInvoiceMandatoryForSa,
  isSaPosPhase2Applicable,
  isSettleOrDepositOrder,
  isToInvoice,
  orderNeedsInvoice,
  partnerChangeForcesNoInvoice,
  restoreZatcaAfterInvoice,
  saAlerts,
  shouldGenerateQrCode,
  shouldPostZatcaEdi,
  toInvoicePlan,
} from '@odoo/addon-l10n-sa-edi-pos';

describe('isInvoiceMandatoryForSa (pos_order.js:19-23)', () => {
  const sa = { isSaCompany: true, isSettlement: false, isSettlingAccount: false };

  test('a regular Saudi order must be invoiced', () => {
    expect(isInvoiceMandatoryForSa(sa)).toBe(true);
  });

  test('a settlement order does not need an invoice', () => {
    expect(isInvoiceMandatoryForSa({ ...sa, isSettlement: true })).toBe(false);
  });

  test('settling a customer account does not need an invoice', () => {
    expect(isInvoiceMandatoryForSa({ ...sa, isSettlingAccount: true })).toBe(false);
  });

  test('a missing ui state is not settling', () => {
    expect(
      isInvoiceMandatoryForSa({
        isSaCompany: true,
        isSettlement: false,
        isSettlingAccount: undefined,
      }),
    ).toBe(true);
  });

  test('a non-Saudi order is not mandatory', () => {
    expect(isInvoiceMandatoryForSa({ ...sa, isSaCompany: false })).toBe(false);
  });
});

describe('to_invoice decisions (pos_order.js:8-13, 25-38)', () => {
  test('setup forces to_invoice for a mandatory order and keeps it otherwise', () => {
    expect(initialToInvoice(true, false)).toBe(true);
    expect(initialToInvoice(false, false)).toBe(false);
    expect(initialToInvoice(false, true)).toBe(true);
  });

  test('isToInvoice returns true for a mandatory order, whatever the base value', () => {
    expect(isToInvoice(true, false)).toBe(true);
    expect(isToInvoice(false, false)).toBe(false);
    expect(isToInvoice(false, true)).toBe(true);
  });

  test('setToInvoice asserts editability and forces true for a mandatory order', () => {
    expect(toInvoicePlan(true)).toEqual({ assertEditable: true, forcedToInvoice: true });
  });

  test('setToInvoice delegates to the base setter otherwise', () => {
    expect(toInvoicePlan(false)).toEqual({ assertEditable: false, forcedToInvoice: null });
  });

  test('a partner change turns invoicing off on a Saudi settlement', () => {
    expect(partnerChangeForcesNoInvoice({ isSaCompany: true, mandatory: false })).toBe(true);
    expect(partnerChangeForcesNoInvoice({ isSaCompany: true, mandatory: true })).toBe(false);
    expect(partnerChangeForcesNoInvoice({ isSaCompany: false, mandatory: false })).toBe(false);
  });
});

describe('shouldGenerateQrCode (pos_order.js:59-64)', () => {
  test('a Saudi legal document generates the QR', () => {
    expect(shouldGenerateQrCode({ isSaCompany: true, qrCodeStr: 'qr', ediState: 'accepted' })).toBe(
      true,
    );
  });

  test('a non-Saudi company never generates it', () => {
    expect(
      shouldGenerateQrCode({ isSaCompany: false, qrCodeStr: 'qr', ediState: 'accepted' }),
    ).toBe(false);
  });

  test('an illegal document never generates it', () => {
    expect(shouldGenerateQrCode({ isSaCompany: true, qrCodeStr: null, ediState: 'accepted' })).toBe(
      false,
    );
    expect(shouldGenerateQrCode({ isSaCompany: true, qrCodeStr: 'qr', ediState: 'rejected' })).toBe(
      false,
    );
  });
});

describe('saAlerts (pos_order.js:66-68)', () => {
  test('returns the move alerts', () => {
    expect(saAlerts({ _l10n_sa_alerts: [{ message: 'A' }] })).toEqual([{ message: 'A' }]);
  });

  test('returns an empty list without a move or alerts', () => {
    expect(saAlerts(null)).toEqual([]);
    expect(saAlerts(undefined)).toEqual([]);
    expect(saAlerts({})).toEqual([]);
  });
});

describe('isSaPosPhase2Applicable (pos_order.py:20-23)', () => {
  const base = {
    phase1Applicable: true,
    state: 'paid',
    journalReadyToSubmit: true,
    hasEdiDocument: true,
    checkDocument: true,
  };

  test('a paid order with a document on an onboarded journal applies', () => {
    expect(isSaPosPhase2Applicable(base)).toBe(true);
  });

  test('a done order applies too', () => {
    expect(isSaPosPhase2Applicable({ ...base, state: 'done' })).toBe(true);
  });

  test('draft and cancelled orders do not', () => {
    expect(isSaPosPhase2Applicable({ ...base, state: 'draft' })).toBe(false);
    expect(isSaPosPhase2Applicable({ ...base, state: 'cancel' })).toBe(false);
  });

  test('each prerequisite can veto', () => {
    expect(isSaPosPhase2Applicable({ ...base, phase1Applicable: false })).toBe(false);
    expect(isSaPosPhase2Applicable({ ...base, journalReadyToSubmit: false })).toBe(false);
    expect(isSaPosPhase2Applicable({ ...base, hasEdiDocument: false })).toBe(false);
  });

  test('without a document it applies only when the document check is skipped', () => {
    expect(isSaPosPhase2Applicable({ ...base, hasEdiDocument: false, checkDocument: false })).toBe(
      true,
    );
  });
});

describe('_generate_pos_order_invoice decisions (pos_order.py:29-45)', () => {
  test('the ZATCA restore branch runs only for a Saudi company with the PDF deferred', () => {
    expect(restoreZatcaAfterInvoice(false, 'SA')).toBe(true);
  });

  test('it does not run when the PDF is generated or the company is not Saudi', () => {
    expect(restoreZatcaAfterInvoice(true, 'SA')).toBe(false);
    expect(restoreZatcaAfterInvoice(false, 'AE')).toBe(false);
    expect(restoreZatcaAfterInvoice(false, null)).toBe(false);
  });

  test('an order without an account move needs an invoice', () => {
    expect(orderNeedsInvoice(null)).toBe(true);
    expect(orderNeedsInvoice(undefined)).toBe(true);
    expect(orderNeedsInvoice(42)).toBe(false);
  });

  test('ZATCA is posted only with an invoice, phase 2 and no alerts', () => {
    expect(
      shouldPostZatcaEdi({ invoiceExists: true, phase2Applicable: true, hasAlerts: false }),
    ).toBe(true);
    expect(
      shouldPostZatcaEdi({ invoiceExists: false, phase2Applicable: true, hasAlerts: false }),
    ).toBe(false);
    expect(
      shouldPostZatcaEdi({ invoiceExists: true, phase2Applicable: false, hasAlerts: false }),
    ).toBe(false);
    expect(
      shouldPostZatcaEdi({ invoiceExists: true, phase2Applicable: true, hasAlerts: true }),
    ).toBe(false);
  });
});

describe('isSettleOrDepositOrder (pos_order.py:10-18)', () => {
  test('uses the same capability-guarded line check', () => {
    expect(isSettleOrDepositOrder({ methodAvailable: false, lines: [true] })).toBe(false);
    expect(isSettleOrDepositOrder({ methodAvailable: true, lines: [false, true] })).toBe(true);
  });
});

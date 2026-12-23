import { describe, expect, test } from 'bun:test';

import {
  EDI_ERROR_STATES,
  SETTLEMENT_ERROR_BODY,
  SETTLEMENT_ERROR_TITLE,
  ZATCA_VALIDATION_ERROR_TITLE,
  finalizeValidationPlan,
  invoiceDownloadPlan,
  settlementValidationPlan,
  shouldDownloadInvoice,
  syncAllOrdersContext,
} from '@odoo/addon-l10n-sa-edi-pos';

describe('shouldDownloadInvoice (order_payment_validation.js:8-16)', () => {
  test('a Saudi order never downloads the invoice', () => {
    expect(shouldDownloadInvoice({ hasOrder: true, isSaCompany: true, baseValue: true })).toBe(
      false,
    );
  });

  test('another company keeps the base answer', () => {
    expect(shouldDownloadInvoice({ hasOrder: true, isSaCompany: false, baseValue: true })).toBe(
      true,
    );
    expect(shouldDownloadInvoice({ hasOrder: true, isSaCompany: false, baseValue: false })).toBe(
      false,
    );
  });

  test('without an order the base answer is kept', () => {
    expect(shouldDownloadInvoice({ hasOrder: false, isSaCompany: false, baseValue: true })).toBe(
      true,
    );
  });
});

describe('finalizeValidationPlan (order_payment_validation.js:17-57)', () => {
  const base = {
    invoiceMandatory: true,
    finalized: true,
    ediState: 'accepted',
    posReference: 'POS/0001',
    accountMoveId: 42,
    alerts: [],
  };

  test('does nothing when the invoice is not mandatory', () => {
    expect(finalizeValidationPlan({ ...base, invoiceMandatory: false })).toEqual({
      applies: false,
      ediError: null,
      alerts: null,
    });
  });

  test('does nothing before the order is finalized', () => {
    expect(finalizeValidationPlan({ ...base, finalized: false }).applies).toBe(false);
  });

  test('an accepted order opens no dialog', () => {
    expect(finalizeValidationPlan(base)).toEqual({ applies: true, ediError: null, alerts: null });
  });

  test('a warning state opens no error dialog', () => {
    expect(finalizeValidationPlan({ ...base, ediState: 'warning' }).ediError).toBeNull();
  });

  test('a rejected state links to the invoice when an account move exists', () => {
    const plan = finalizeValidationPlan({ ...base, ediState: 'rejected' });
    expect(plan.ediError?.title).toBe(ZATCA_VALIDATION_ERROR_TITLE);
    expect(plan.ediError?.body).toContain(
      '<a target="_blank" href="/odoo/customer-invoices/42" class="text-info fw-bolder">Invoice</a>',
    );
    expect(plan.ediError?.body).toStartWith(
      'The Receipt and Invoice generated here are not valid documents as there is an error in their processing. You need to resolve the errors first in ',
    );
    expect(plan.ediError?.body).toEndWith(
      '. Upon Successful submission, you can reprint the Invoice and the Receipt.',
    );
  });

  test('without an account move the message points at the backend with the POS reference', () => {
    const plan = finalizeValidationPlan({ ...base, ediState: 'error', accountMoveId: null });
    expect(plan.ediError?.body).toContain('POS/0001 by going to Backend > Orders > Invoice');
  });

  test('unknown is an error state too', () => {
    expect(finalizeValidationPlan({ ...base, ediState: 'unknown' }).ediError).not.toBeNull();
  });

  test('the error states are exactly rejected, error and unknown', () => {
    expect([...EDI_ERROR_STATES]).toEqual(['rejected', 'error', 'unknown']);
  });

  test('alerts open a second dialog with one dash line per alert', () => {
    const plan = finalizeValidationPlan({
      ...base,
      alerts: [{ message: 'First' }, { message: 'Second' }],
    });
    expect(plan.alerts).toEqual({
      title: ZATCA_VALIDATION_ERROR_TITLE,
      body: '- First\n- Second',
    });
  });

  test('an error dialog and an alerts dialog can both open', () => {
    const plan = finalizeValidationPlan({
      ...base,
      ediState: 'rejected',
      alerts: [{ message: 'First' }],
    });
    expect(plan.ediError).not.toBeNull();
    expect(plan.alerts).not.toBeNull();
  });
});

describe('settlementValidationPlan (order_payment_validation.js:59-72)', () => {
  test('mixed settlement and regular lines are blocked', () => {
    expect(settlementValidationPlan([true, false])).toEqual({
      blocked: true,
      dialog: { title: SETTLEMENT_ERROR_TITLE, body: SETTLEMENT_ERROR_BODY },
    });
  });

  test('an all-settlement order proceeds', () => {
    expect(settlementValidationPlan([true, true]).blocked).toBe(false);
  });

  test('an order without settlement lines proceeds', () => {
    expect(settlementValidationPlan([false, false]).blocked).toBe(false);
  });

  test('an empty order proceeds', () => {
    expect(settlementValidationPlan([]).blocked).toBe(false);
  });

  test('lines without the pos_settle_due method never count', () => {
    expect(settlementValidationPlan([undefined, undefined]).blocked).toBe(false);
    expect(settlementValidationPlan([true, undefined]).blocked).toBe(true);
  });
});

describe('syncAllOrdersContext (pos_store.js:5-13)', () => {
  test('a Saudi company defers PDF generation', () => {
    expect(syncAllOrdersContext({ generate_pdf: true, other: 1 }, 'SA')).toEqual({
      generate_pdf: false,
      other: 1,
    });
  });

  test('another company keeps the context', () => {
    expect(syncAllOrdersContext({ generate_pdf: true }, 'AE')).toEqual({ generate_pdf: true });
    expect(syncAllOrdersContext({}, null)).toEqual({});
  });

  test('does not mutate the base context', () => {
    const context = { generate_pdf: true };
    syncAllOrdersContext(context, 'SA');
    expect(context).toEqual({ generate_pdf: true });
  });
});

describe('invoiceDownloadPlan (invoice_button.js:4-21)', () => {
  test('a Saudi order with an invoice reads it and ensures the PDF', () => {
    expect(invoiceDownloadPlan({ isSaCompany: true, accountMoveId: 42 })).toEqual({
      readOrder: true,
      ensureInvoicePdf: true,
    });
  });

  test('a Saudi order without an invoice only reads it', () => {
    expect(invoiceDownloadPlan({ isSaCompany: true, accountMoveId: null })).toEqual({
      readOrder: true,
      ensureInvoicePdf: false,
    });
  });

  test('another company does neither', () => {
    expect(invoiceDownloadPlan({ isSaCompany: false, accountMoveId: 42 })).toEqual({
      readOrder: false,
      ensureInvoicePdf: false,
    });
  });
});

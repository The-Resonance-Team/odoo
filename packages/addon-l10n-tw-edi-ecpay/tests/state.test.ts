import { describe, expect, test } from 'bun:test';

import {
  cancelRequestAction,
  computeCarrierInfo,
  computeIsB2b,
  computeIsPrint,
  computeLoveCode,
  computeNeedCancelRequest,
  computeShowResetToDraft,
  draftResetPlan,
  printInvoiceGuard,
} from '@odoo/addon-l10n-tw-edi-ecpay';

describe('button visibility and cancel request', () => {
  test('a sent non-invalid invoice hides reset to draft', () => {
    expect(computeShowResetToDraft(true, { moveType: 'out_invoice', ediState: 'invoiced' })).toBe(
      false,
    );
    expect(computeShowResetToDraft(true, { moveType: 'out_invoice', ediState: 'valid' })).toBe(
      false,
    );
    expect(computeShowResetToDraft(true, { moveType: 'out_invoice', ediState: 'invalid' })).toBe(
      true,
    );
    expect(computeShowResetToDraft(true, { moveType: 'out_invoice', ediState: false })).toBe(true);
  });

  test('a refund with a refund state hides reset to draft', () => {
    expect(computeShowResetToDraft(true, { moveType: 'out_refund', refundState: 'agreed' })).toBe(
      false,
    );
    expect(computeShowResetToDraft(false, { moveType: 'out_refund', refundState: false })).toBe(
      false,
    );
  });

  test('need cancel request extends the base need', () => {
    expect(computeNeedCancelRequest(false, 'invoiced')).toBe(true);
    expect(computeNeedCancelRequest(false, 'valid')).toBe(true);
    expect(computeNeedCancelRequest(false, 'invalid')).toBe(false);
    expect(computeNeedCancelRequest(true, false)).toBe(true);
  });

  test('the cancel action opens the ECPay wizard for an issued invoice', () => {
    expect(
      cancelRequestAction({ id: 5, ediState: 'invoiced', baseNeedCancelRequest: false }),
    ).toEqual({
      name: 'Cancel Ecpay Invoice',
      type: 'ir.actions.act_window',
      view_type: 'form',
      view_mode: 'form',
      res_model: 'l10n_tw_edi.invoice.cancel',
      target: 'new',
      context: { default_invoice_id: 5 },
    });
    expect(
      cancelRequestAction({ id: 5, ediState: 'valid', baseNeedCancelRequest: false })?.res_model,
    ).toBe('l10n_tw_edi.invoice.cancel');
    expect(
      cancelRequestAction({ id: 5, ediState: 'invalid', baseNeedCancelRequest: true }),
    ).toBeNull();
    expect(
      cancelRequestAction({ id: 5, ediState: false, baseNeedCancelRequest: false }),
    ).toBeNull();
  });
});

describe('draftResetPlan', () => {
  test('a cancelled invalidated invoice clears the ECPay fields and file', () => {
    expect(draftResetPlan({ dbState: 'cancel', ediState: 'invalid' })).toEqual({
      values: {
        l10n_tw_edi_related_number: false,
        l10n_tw_edi_state: false,
        l10n_tw_edi_ecpay_invoice_id: false,
        l10n_tw_edi_invoice_create_date: false,
        l10n_tw_edi_invalidate_reason: false,
      },
      unlinkFileAttachment: true,
    });
  });

  test('other states are left alone', () => {
    expect(draftResetPlan({ dbState: 'cancel', ediState: 'valid' })).toEqual({
      values: null,
      unlinkFileAttachment: false,
    });
    expect(draftResetPlan({ dbState: 'posted', ediState: 'invalid' })).toEqual({
      values: null,
      unlinkFileAttachment: false,
    });
  });
});

describe('print and carrier computes', () => {
  test('computeIsPrint keeps the Odoo string-versus-integer comparison', () => {
    expect(computeIsPrint({ loveCode: '123' })).toBe(false);
    // Odoo compares "1" in [1, 2]: false, so the VAT branch does not fire.
    expect(computeIsPrint({ partnerVat: '24153791', carrierType: '1' })).toBeUndefined();
    expect(computeIsPrint({ partnerVat: '24153791', carrierType: 1 })).toBe(false);
    expect(computeIsPrint({})).toBeUndefined();
  });

  test('computeLoveCode clears the love code when another carrier exists', () => {
    expect(computeLoveCode({ isPrint: true })).toBe(false);
    expect(computeLoveCode({ carrierType: '1' })).toBe(false);
    expect(computeLoveCode({ partnerVat: '24153791' })).toBe(false);
    expect(computeLoveCode({})).toBeUndefined();
  });

  test('computeCarrierInfo clears all carrier fields', () => {
    expect(computeCarrierInfo({ isPrint: true })).toEqual({
      carrierType: false,
      carrierNumber: false,
      carrierNumber2: false,
    });
    expect(computeCarrierInfo({ loveCode: '123' })).toEqual({
      carrierType: false,
      carrierNumber: false,
      carrierNumber2: false,
    });
    expect(computeCarrierInfo({})).toBeUndefined();
  });

  test('computeIsB2b follows the commercial partner company flag', () => {
    expect(computeIsB2b(true)).toBe(true);
    expect(computeIsB2b(false)).toBe(false);
  });
});

describe('printInvoiceGuard', () => {
  const printable = {
    id: 3,
    ediState: 'valid',
    ecpayInvoiceId: 'AB11100099',
    isPrint: true,
    isB2b: false,
  };

  test('a sent, printable invoice opens the print wizard', () => {
    const result = printInvoiceGuard(printable);
    expect('action' in result && result.action).toEqual({
      name: 'Print Ecpay Invoice',
      type: 'ir.actions.act_window',
      view_type: 'form',
      view_mode: 'form',
      res_model: 'l10n_tw_edi.invoice.print',
      target: 'new',
      context: { default_invoice_id: 3 },
    });
  });

  test('B2B is printable without the print flag', () => {
    expect('action' in printInvoiceGuard({ ...printable, isPrint: false, isB2b: true })).toBe(true);
  });

  test('an unsent, invalid or non-printable invoice is refused', () => {
    const message =
      'You cannot print an invoice that was not sent to Ecpay, without the print flag, or that is invalid.';
    expect(printInvoiceGuard({ ...printable, ediState: 'invalid' })).toEqual({ error: message });
    expect(printInvoiceGuard({ ...printable, ecpayInvoiceId: false })).toEqual({ error: message });
    expect(printInvoiceGuard({ ...printable, isPrint: false })).toEqual({ error: message });
  });
});

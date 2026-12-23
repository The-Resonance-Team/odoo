import { describe, expect, test } from 'bun:test';

import {
  joPosComputedXmlUrl,
  joPosDownloadGuard,
  joPosInvoiceLinkDecision,
  joPosInvoiceTypeCodeName,
  joPosInvoiceVals,
  joPosIsCashFromJournal,
  joPosIsEdiNeeded,
  joPosIsSingleOrder,
  joPosLoadedFields,
  joPosPaymentMethodCode,
  joPosPaymentType,
  joPosQrOnStateChange,
  joPosScopeCode,
  joPosShouldComputeXml,
  joPosShouldSendOnPaid,
  joPosSubmissionResult,
  joPosTaxPayerTypeCode,
  joPosUuid,
  joPosXmlAttachmentName,
} from '@odoo/addon-l10n-jo-edi-pos';

// Ported from odoo-old/addons/l10n_jo_edi_pos/models (Odoo 20 @ 67611077d3ee).
// Odoo runs these through recordsets; the rewrite calls the pure decisions with
// the same field values.

describe('POS order codes (pos_order.py:49-68, pos_edi_ubl_21_jo.py:164-165)', () => {
  test('scope is always 0', () => {
    expect(joPosScopeCode()).toBe('0');
  });

  test('payment type is decided by the distinct cash flags', () => {
    expect(joPosPaymentType([])).toBeNull();
    expect(joPosPaymentType([true])).toBe('cash');
    expect(joPosPaymentType([false])).toBe('receivable');
    expect(joPosPaymentType([true, true])).toBe('cash');
    expect(joPosPaymentType([false, false])).toBe('receivable');
    expect(joPosPaymentType([true, false])).toBeNull();
  });

  test('payment method code: cash 1, else 2', () => {
    expect(joPosPaymentMethodCode('cash')).toBe('1');
    expect(joPosPaymentMethodCode('receivable')).toBe('2');
    expect(joPosPaymentMethodCode(null)).toBe('2');
  });

  test('taxpayer type codes and the income fallback', () => {
    expect(joPosTaxPayerTypeCode('income')).toBe('1');
    expect(joPosTaxPayerTypeCode('sales')).toBe('2');
    expect(joPosTaxPayerTypeCode('special')).toBe('3');
    expect(joPosTaxPayerTypeCode(null)).toBe('1');
    expect(joPosTaxPayerTypeCode('other')).toBe('1');
  });

  test('three-digit InvoiceTypeCode name (test_different_payment_methods)', () => {
    expect(joPosInvoiceTypeCodeName({ paymentType: 'cash', taxPayerType: 'income' })).toBe('011');
    expect(joPosInvoiceTypeCodeName({ paymentType: 'receivable', taxPayerType: 'income' })).toBe(
      '021',
    );
    expect(joPosInvoiceTypeCodeName({ paymentType: 'cash', taxPayerType: 'sales' })).toBe('012');
    expect(joPosInvoiceTypeCodeName({ paymentType: null, taxPayerType: 'special' })).toBe('023');
  });
});

describe('POS order flags (pos_order.py:39-50, 141-149, 165-172, 187-188)', () => {
  test('a Jordan order without a UUID generates one', () => {
    const generated = joPosUuid({
      countryCode: 'JO',
      current: null,
      generate: () => 'uuid-1',
    });
    expect(generated).toBe('uuid-1');
    expect(joPosUuid({ countryCode: 'JO', current: 'uuid-2' })).toBe('uuid-2');
    expect(joPosUuid({ countryCode: 'US', current: null })).toBeNull();
  });

  test('the generator is only called when needed', () => {
    let calls = 0;
    joPosUuid({
      countryCode: 'US',
      current: null,
      generate: () => {
        calls += 1;
        return 'uuid-1';
      },
    });
    expect(calls).toBe(0);
  });

  test('changing the state clears the QR', () => {
    expect(joPosQrOnStateChange()).toBeNull();
  });

  test('paid Jordan orders are sent only when the company enabled JoFotara', () => {
    expect(joPosShouldSendOnPaid('JO', true)).toBe(true);
    expect(joPosShouldSendOnPaid('JO', false)).toBe(false);
    expect(joPosShouldSendOnPaid('US', true)).toBe(false);
  });

  test('computed XML only for a Jordan order with an error', () => {
    expect(joPosShouldComputeXml('JO', true)).toBe(true);
    expect(joPosShouldComputeXml('JO', false)).toBe(false);
    expect(joPosShouldComputeXml('US', true)).toBe(false);
  });

  test('single Jordan order', () => {
    expect(joPosIsSingleOrder(1, 'JO')).toBe(true);
    expect(joPosIsSingleOrder(2, 'JO')).toBe(false);
    expect(joPosIsSingleOrder(1, 'US')).toBe(false);
  });

  test('a POS move linked to POS orders never needs its own EDI', () => {
    expect(joPosIsEdiNeeded(true, true)).toBe(false);
    expect(joPosIsEdiNeeded(true, false)).toBe(true);
    expect(joPosIsEdiNeeded(false, false)).toBe(false);
  });
});

describe('POS field mapping (account_move.py:7-11, pos_payment_method.py:14-17, res_company.py:11-16)', () => {
  test('cash payment methods follow the journal type', () => {
    expect(joPosIsCashFromJournal('cash')).toBe(true);
    expect(joPosIsCashFromJournal('bank')).toBe(false);
    expect(joPosIsCashFromJournal(null)).toBe(false);
  });

  test('only a Jordan fiscal country loads the JoFotara switch', () => {
    expect(joPosLoadedFields(['a', 'b'], 'JO')).toEqual(['a', 'b', 'l10n_jo_edi_pos_enabled']);
    expect(joPosLoadedFields(['a'], 'US')).toEqual(['a']);
    expect(joPosLoadedFields(['a'], null)).toEqual(['a']);
    const fields = ['a'];
    joPosLoadedFields(fields, 'JO');
    expect(fields).toEqual(['a']);
  });
});

describe('XML attachment and download (pos_order.py:88-89, 174-185)', () => {
  test('attachment name replaces slashes', () => {
    expect(joPosXmlAttachmentName('EIN/998833/0')).toBe('EIN_998833_0_edi.xml');
  });

  test('computed XML URL is the web content URL of the binary field', () => {
    expect(joPosComputedXmlUrl({ id: 42, filename: 'EIN_998833_0_edi.xml' })).toBe(
      '/web/content/?model=pos.order&id=42&field=l10n_jo_edi_pos_computed_xml&filename=EIN_998833_0_edi.xml&mimetype=application%2Fxml&download=true',
    );
  });

  test('download is guarded by the validation errors', () => {
    expect(joPosDownloadGuard([])).toBeNull();
    expect(joPosDownloadGuard(['first', 'second'])).toBe(
      'The following errors have to be fixed in order to create an XML:\nfirst\nsecond',
    );
  });
});

describe('invoice values and linking (pos_order.py:190-224)', () => {
  const baseVals = { name: 'POS/1', amount_total: 10 };

  test('a non-Jordan order keeps the base values untouched', () => {
    const vals = joPosInvoiceVals({
      baseVals,
      isSingleJoOrder: false,
      returnReason: 'reason',
      uuid: 'uuid-1',
      state: 'sent',
      error: 'error',
      paymentMethodLineId: 5,
    });
    expect(vals).toEqual(baseVals);
  });

  test('a single Jordan order copies the JoFotara values onto the invoice', () => {
    const vals = joPosInvoiceVals({
      baseVals,
      isSingleJoOrder: true,
      returnReason: 'reason',
      uuid: 'uuid-1',
      state: 'demo',
      error: null,
      paymentMethodLineId: 5,
    });
    expect(vals).toEqual({
      name: 'POS/1',
      amount_total: 10,
      ref: 'reason',
      l10n_jo_edi_uuid: 'uuid-1',
      l10n_jo_edi_state: 'demo',
      l10n_jo_edi_error: null,
      l10n_jo_edi_invoice_type: 'local',
      preferred_payment_method_line_id: 5,
    });
  });

  test('XML and QR are linked only to an invoice of a single Jordan order', () => {
    expect(
      joPosInvoiceLinkDecision({
        isSingleJoOrder: true,
        hasInvoice: true,
        hasXmlAttachment: true,
        hasQr: true,
      }),
    ).toEqual({ createXmlAttachment: true, linkQr: true });
    expect(
      joPosInvoiceLinkDecision({
        isSingleJoOrder: false,
        hasInvoice: true,
        hasXmlAttachment: true,
        hasQr: true,
      }),
    ).toEqual({ createXmlAttachment: false, linkQr: false });
    expect(
      joPosInvoiceLinkDecision({
        isSingleJoOrder: true,
        hasInvoice: false,
        hasXmlAttachment: true,
        hasQr: true,
      }),
    ).toEqual({ createXmlAttachment: false, linkQr: false });
    expect(
      joPosInvoiceLinkDecision({
        isSingleJoOrder: true,
        hasInvoice: true,
        hasXmlAttachment: false,
        hasQr: false,
      }),
    ).toEqual({ createXmlAttachment: false, linkQr: false });
  });
});

describe('JoFotara response (pos_order.py:70-86)', () => {
  test('a lone error is a failure', () => {
    expect(joPosSubmissionResult({ error: 'Invalid tax number' })).toEqual({
      error: 'Invalid tax number',
    });
  });

  test('an error with other keys falls through to the QR', () => {
    expect(joPosSubmissionResult({ error: 'x', EINV_QR: 'qr' })).toEqual({ qr: 'qr' });
    expect(joPosSubmissionResult({ error: 'x', other: 1 })).toEqual({ qr: '' });
  });

  test('the QR value is stringified like Python str', () => {
    expect(joPosSubmissionResult({ EINV_QR: 'JO-123' })).toEqual({ qr: 'JO-123' });
    expect(joPosSubmissionResult({ EINV_QR: 123 })).toEqual({ qr: '123' });
    expect(joPosSubmissionResult({ EINV_QR: null })).toEqual({ qr: 'None' });
    expect(joPosSubmissionResult({})).toEqual({ qr: '' });
  });
});

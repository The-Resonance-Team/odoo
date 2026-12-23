import { describe, expect, test } from 'bun:test';

import {
  ECPAY_UPLOAD_ERROR_MESSAGE,
  ordersNeedingUniformInvoice,
  posStoreInvoicePlan,
  type UniformInvoiceStoreResponse,
} from '@odoo/addon-l10n-tw-edi-ecpay-pos';

const fullResponse: UniformInvoiceStoreResponse = {
  invoice_month: '115年1-2月',
  iis_number: 'AB11100099',
  iis_create_date: '2026-01-15 02:00:00',
  iis_random_number: '6868',
  iis_tax_amount: 50,
  l10n_tw_edi_invoice_amount: 1050,
  iis_identifier: 'identifier',
  l10n_tw_edi_carrier_type: '1',
  l10n_tw_edi_carrier_number: '12345678',
  iis_category: 'B2C',
  l10n_tw_edi_ecpay_seller_identifier: '12345678',
  pos_barcode: 'POS123',
  qrcode_left: 'LEFT',
  qrcode_right: 'RIGHT',
};

describe('POS store uniform invoice handling', () => {
  test('no response changes nothing', () => {
    expect(
      posStoreInvoicePlan({ uniformInvoice: null, isSinglyInvoiced: true, throwError: true }),
    ).toEqual({ kind: 'ignore' });
    expect(
      posStoreInvoicePlan({ uniformInvoice: undefined, isSinglyInvoiced: true, throwError: false }),
    ).toEqual({ kind: 'ignore' });
  });

  test('a successful response copies all invoice values onto the order', () => {
    expect(
      posStoreInvoicePlan({
        uniformInvoice: fullResponse,
        isSinglyInvoiced: true,
        throwError: false,
      }),
    ).toEqual({ kind: 'apply', values: fullResponse });
  });

  test('an error on a singly invoiced order is kept, with the alert body when throwing', () => {
    const uniformInvoice = { ecpay_error: 'Invoice <b>INV/1</b> failed' };
    expect(
      posStoreInvoicePlan({ uniformInvoice, isSinglyInvoiced: true, throwError: true }),
    ).toEqual({
      kind: 'error',
      ecpayError: 'Invoice <b>INV/1</b> failed',
      alertBody: '\n ' + ECPAY_UPLOAD_ERROR_MESSAGE + 'Invoice INV/1 failed',
      logMessage: null,
    });
    expect(
      posStoreInvoicePlan({ uniformInvoice, isSinglyInvoiced: true, throwError: false }),
    ).toEqual({
      kind: 'error',
      ecpayError: 'Invoice <b>INV/1</b> failed',
      alertBody: null,
      logMessage: ECPAY_UPLOAD_ERROR_MESSAGE,
    });
  });

  test('an error on a non-singly-invoiced order still applies the response fields', () => {
    const plan = posStoreInvoicePlan({
      uniformInvoice: { ecpay_error: 'boom' },
      isSinglyInvoiced: false,
      throwError: true,
    });
    expect(plan.kind).toBe('apply');
    if (plan.kind !== 'apply') {
      throw new Error('expected apply');
    }
    expect(plan.values.invoice_month).toBeUndefined();
    expect(plan.values.qrcode_right).toBeUndefined();
  });

  test('only orders flagged isPrintEcpayInvoice need the uniform invoice', () => {
    const orders = [
      { name: 'a', isPrintEcpayInvoice: true },
      { name: 'b', isPrintEcpayInvoice: false },
      { name: 'c' },
    ];
    expect(ordersNeedingUniformInvoice(orders).map((order) => order.name)).toEqual(['a']);
  });
});

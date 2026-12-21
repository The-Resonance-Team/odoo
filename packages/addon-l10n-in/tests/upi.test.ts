import { describe, expect, test } from 'bun:test';

import { shouldGenerateUpiQr, upiPaymentUrl } from '@odoo/addon-l10n-in';

describe('UPI QR payload', () => {
  test('only for an Indian UPI company on a customer invoice with a residual', () => {
    expect(
      shouldGenerateUpiQr({ upiId: 'test@upi', amountResidual: 110, moveType: 'out_invoice' }),
    ).toBe(true);
    expect(shouldGenerateUpiQr({ upiId: null, amountResidual: 110, moveType: 'out_invoice' })).toBe(
      false,
    );
    expect(
      shouldGenerateUpiQr({ upiId: 'test@upi', amountResidual: 0, moveType: 'out_invoice' }),
    ).toBe(false);
    expect(
      shouldGenerateUpiQr({ upiId: 'test@upi', amountResidual: 110, moveType: 'in_invoice' }),
    ).toBe(false);
  });

  test('the URL is the raw Odoo interpolation', () => {
    expect(
      upiPaymentUrl({
        upiId: 'test@upi',
        companyName: 'Odoo In Pvt Ltd',
        amountResidual: 110,
        paymentReference: 'INV/2025/0001',
        moveName: 'INV/2025/0001',
      }),
    ).toBe(
      'upi://pay?pa=test@upi&pn=Odoo In Pvt Ltd&am=110.0&tr=INV/2025/0001&tn=Payment for INV/2025/0001',
    );
  });

  test('the move name is the reference fallback', () => {
    expect(
      upiPaymentUrl({
        upiId: 'test@upi',
        companyName: 'Odoo In Pvt Ltd',
        amountResidual: 100.5,
        paymentReference: null,
        moveName: 'INV/1',
      }),
    ).toBe('upi://pay?pa=test@upi&pn=Odoo In Pvt Ltd&am=100.5&tr=INV/1&tn=Payment for INV/1');
  });
});

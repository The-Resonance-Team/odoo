import { describe, expect, test } from 'bun:test';

import {
  checkBeforeGenerateInvoiceJson,
  checkBeforeGenerateIssueAllowanceJson,
  type InvoiceJsonCheckInput,
} from '@odoo/addon-l10n-tw-edi-ecpay';

const base: InvoiceJsonCheckInput = {
  companyMerchantId: '1234',
  isPrint: false,
  partner: {
    vat: false,
    addressInline: 'addr',
    email: 'partner@x',
    phone: '+886 123 456 789',
    hasVat: false,
  },
  isB2b: false,
  invoiceType: '07',
  clearanceMark: '1',
  zeroTaxRateReason: '71',
  lines: [{ taxes: [{ taxType: '1', amount: 5, priceInclude: false }] }],
};

describe('checkBeforeGenerateInvoiceJson', () => {
  test('a complete B2C invoice has no error', () => {
    expect(checkBeforeGenerateInvoiceJson(base)).toEqual({ errors: [], delivery: 'none' });
  });

  test('missing merchant id', () => {
    const result = checkBeforeGenerateInvoiceJson({ ...base, companyMerchantId: false });
    expect(result.errors).toContain('Please fill in the ECpay API information in the Setting!');
  });

  test('printing needs the customer address', () => {
    const result = checkBeforeGenerateInvoiceJson({
      ...base,
      isPrint: true,
      partner: { ...base.partner, addressInline: '' },
    });
    expect(result.errors).toContain(
      'Please fill in the customer address for printing Ecpay invoice.',
    );
  });

  test('a VAT partner also needs the address', () => {
    const result = checkBeforeGenerateInvoiceJson({
      ...base,
      partner: { ...base.partner, vat: '24153791', hasVat: true, addressInline: '' },
    });
    expect(result.errors).toContain(
      'Please fill in the customer address for printing Ecpay invoice.',
    );
  });

  test('needs an e-mail or a phone', () => {
    const result = checkBeforeGenerateInvoiceJson({
      ...base,
      partner: { ...base.partner, email: '', phone: '' },
    });
    expect(result.errors).toContain(
      'Please fill in the customer email or phone number for Ecpay invoice creation.',
    );
  });

  test('an invalid phone is rejected by the digit-only check', () => {
    const result = checkBeforeGenerateInvoiceJson({
      ...base,
      partner: { ...base.partner, phone: '123+456+789' },
    });
    expect(result.errors).toContain(
      "Phone number contains invalid characters! It should be in the format: '+886 0997624293'.",
    );
  });

  test('B2B requires a tax id in the 8-digit format', () => {
    const noVat = checkBeforeGenerateInvoiceJson({
      ...base,
      isB2b: true,
      partner: { ...base.partner, vat: false, hasVat: false },
    });
    expect(noVat.errors).toContain(
      'A tax ID is required for company contact or individual contact under a company.',
    );
    const badVat = checkBeforeGenerateInvoiceJson({
      ...base,
      isB2b: true,
      partner: { ...base.partner, vat: '123', hasVat: true },
    });
    expect(badVat.errors).toContain(
      "The tax ID is invalid. It should be in the format: '12345678'.",
    );
  });

  test('invoice type 07 cannot carry tax type 4', () => {
    const result = checkBeforeGenerateInvoiceJson({
      ...base,
      lines: [{ taxes: [{ taxType: '4', specialTaxType: '2', amount: 5, priceInclude: false }] }],
    });
    expect(result.errors).toContain(
      'Invoice type 07 must be used with tax type 1, 2, 3 or 9. Please check the tax type on the invoice lines.',
    );
  });

  test('invoice type 08 needs tax type 3 or 4', () => {
    const result = checkBeforeGenerateInvoiceJson({ ...base, invoiceType: '08' });
    expect(result.errors).toContain(
      'Invoice type 08 must be used with tax type 3 or 4. Please check the tax type on the invoice lines.',
    );
  });

  test('a zero-rate invoice needs the clearance mark and reason', () => {
    const result = checkBeforeGenerateInvoiceJson({
      ...base,
      clearanceMark: false,
      zeroTaxRateReason: false,
      lines: [{ taxes: [{ taxType: '2', amount: 0, priceInclude: false }] }],
    });
    expect(result.errors).toContain(
      'Clearance mark and zero tax rate reason are required for a zero tax rate invoice.',
    );
  });

  test('errors go to the chatter on a website and are raised otherwise', () => {
    const failing: InvoiceJsonCheckInput = { ...base, companyMerchantId: false };
    expect(
      checkBeforeGenerateInvoiceJson({ ...failing, hasWebsiteField: true, websiteId: 3 }).delivery,
    ).toBe('message');
    expect(
      checkBeforeGenerateInvoiceJson({ ...failing, hasWebsiteField: true, websiteId: false })
        .delivery,
    ).toBe('user-error');
    expect(checkBeforeGenerateInvoiceJson(failing).delivery).toBe('user-error');
  });
});

describe('checkBeforeGenerateIssueAllowanceJson', () => {
  const baseAllowance = {
    ecpayInvoiceId: 'AB11100099',
    invoiceName: 'INV/2025/0001',
    isB2b: false,
    refundAgreementType: 'offline',
    partnerEmail: 'partner@x',
    partnerPhone: '+886 123 456 789',
    allowanceNotifyWay: 'email',
  };

  test('valid input', () => {
    expect(checkBeforeGenerateIssueAllowanceJson(baseAllowance)).toBeNull();
  });

  test('an invoice not sent to ECPay keeps the trailing space', () => {
    expect(checkBeforeGenerateIssueAllowanceJson({ ...baseAllowance, ecpayInvoiceId: false })).toBe(
      'You cannot issue an allowance for invoice INV/2025/0001 as it was not sent to Ecpay. ',
    );
  });

  test('B2B and online agreements need the customer e-mail', () => {
    expect(
      checkBeforeGenerateIssueAllowanceJson({
        ...baseAllowance,
        isB2b: true,
        partnerEmail: false,
      }),
    ).toBe('Customer email is needed for notification');
    expect(
      checkBeforeGenerateIssueAllowanceJson({
        ...baseAllowance,
        refundAgreementType: 'online',
        partnerEmail: false,
      }),
    ).toBe('Customer email is needed for notification');
  });

  test('the notification way must have its value', () => {
    expect(checkBeforeGenerateIssueAllowanceJson({ ...baseAllowance, partnerEmail: false })).toBe(
      'Customer email is needed for notification',
    );
    expect(
      checkBeforeGenerateIssueAllowanceJson({
        ...baseAllowance,
        allowanceNotifyWay: 'phone',
        partnerPhone: false,
      }),
    ).toBe('Customer phone is needed for notification');
  });
});

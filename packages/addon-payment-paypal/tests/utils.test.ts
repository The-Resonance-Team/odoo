import { describe, expect, test } from 'bun:test';

import {
  codePointLength,
  floatRepr,
  formatPartnerAddress,
  formatShippingAddress,
  formatVaultPaymentSource,
  normalizePaymentData,
  pythonFloatStr,
  truncateCodePoints,
} from '@odoo/addon-payment-paypal';

const partner = {
  email: 'jane@example.com',
  street: '1 Main St',
  street2: '',
  stateCode: 'CA',
  city: 'SF',
  zip: '94105',
  countryCode: 'US',
} as const;

describe('format_partner_address (utils.py:8-38)', () => {
  test('without a country only the email is sent', () => {
    expect(formatPartnerAddress({ ...partner, countryCode: null })).toEqual({
      email_address: 'jane@example.com',
    });
    expect(formatPartnerAddress({ ...partner, email: null, countryCode: null })).toEqual({});
  });

  test('with a country the non-empty address members are added', () => {
    expect(formatPartnerAddress(partner)).toEqual({
      email_address: 'jane@example.com',
      address: {
        address_line_1: '1 Main St',
        admin_area_1: 'CA',
        admin_area_2: 'SF',
        postal_code: '94105',
        country_code: 'US',
      },
    });
    expect(formatPartnerAddress({ ...partner, street2: 'Suite 2' })).toEqual({
      email_address: 'jane@example.com',
      address: {
        address_line_1: '1 Main St',
        address_line_2: 'Suite 2',
        admin_area_1: 'CA',
        admin_area_2: 'SF',
        postal_code: '94105',
        country_code: 'US',
      },
    });
  });
});

describe('format_shipping_address (utils.py:41-65)', () => {
  const complete = {
    ...partner,
    countryStateRequired: false,
    countryZipApplicability: 'optional',
  } as const;

  test('no sales order and no invoice gives no shipping member', () => {
    expect(formatShippingAddress({})).toEqual({});
  });

  test('a complete delivery address is sent', () => {
    expect(formatShippingAddress({ saleOrderShippingPartner: complete })).toEqual({
      shipping: {
        email_address: 'jane@example.com',
        address: {
          address_line_1: '1 Main St',
          admin_area_1: 'CA',
          admin_area_2: 'SF',
          postal_code: '94105',
          country_code: 'US',
        },
      },
    });
  });

  test('a non-empty sale order set never falls back to invoices', () => {
    expect(
      formatShippingAddress({
        saleOrderShippingPartner: null,
        invoiceShippingPartner: complete,
      }),
    ).toEqual({});
  });

  test('invoices are used when there are no sale orders', () => {
    expect(formatShippingAddress({ invoiceShippingPartner: complete })).toEqual({
      shipping: {
        email_address: 'jane@example.com',
        address: {
          address_line_1: '1 Main St',
          admin_area_1: 'CA',
          admin_area_2: 'SF',
          postal_code: '94105',
          country_code: 'US',
        },
      },
    });
  });

  test('a zip required by the country must be present', () => {
    expect(
      formatShippingAddress({
        saleOrderShippingPartner: {
          ...complete,
          zip: null,
          countryZipApplicability: 'required',
        },
      }),
    ).toEqual({});
    expect(
      formatShippingAddress({
        saleOrderShippingPartner: {
          ...complete,
          zip: null,
          countryZipApplicability: 'optional',
        },
      }),
    ).not.toEqual({});
  });

  test('a state required by the country must be present', () => {
    expect(
      formatShippingAddress({
        saleOrderShippingPartner: {
          ...complete,
          stateCode: null,
          countryStateRequired: true,
        },
      }),
    ).toEqual({});
  });
});

describe('format_vault_payment_source (utils.py:68-85)', () => {
  test('merges the payment source member and wraps the vault attributes', () => {
    expect(
      formatVaultPaymentSource(
        {
          id: 'VAULT1',
          customer: { id: 'C1' },
          payment_source: { paypal: { email_address: 'buyer@example.com' } },
        },
        'paypal',
      ),
    ).toEqual({
      paypal: {
        email_address: 'buyer@example.com',
        attributes: { vault: { id: 'VAULT1', customer: { id: 'C1' } } },
      },
    });
  });

  test('missing id and customer serialize as null and empty object', () => {
    expect(formatVaultPaymentSource({}, 'card')).toEqual({
      card: { attributes: { vault: { id: null, customer: {} } } },
    });
  });
});

describe('normalize_payment_data (utils.py:88-127)', () => {
  test('order creation data is flattened', () => {
    const data = {
      id: 'ORDER1',
      intent: 'CAPTURE',
      status: 'PAYER_ACTION_REQUIRED',
      payment_source: { paypal: { account_id: 'A' } },
      purchase_units: [{ reference_id: 'REF1', amount: { currency_code: 'EUR', value: '10.0' } }],
    };
    const normalized = normalizePaymentData(data);
    expect(normalized).toMatchObject({
      id: 'ORDER1',
      status: 'PAYER_ACTION_REQUIRED',
      txn_type: 'CAPTURE',
      reference_id: 'REF1',
      payment_source: { paypal: { account_id: 'A' } },
      purchase_units: data.purchase_units,
    });
    expect(normalized.amount).toEqual({ currency_code: 'EUR', value: '10.0' });
  });

  test('capture data comes from the first capture', () => {
    const normalized = normalizePaymentData(
      {
        status: 'COMPLETED',
        payment_source: { paypal: { account_id: 'A' } },
        purchase_units: [
          {
            reference_id: 'REF1',
            payments: {
              captures: [
                {
                  id: 'CAP1',
                  status: 'COMPLETED',
                  amount: { currency_code: 'EUR', value: '23.0' },
                },
              ],
            },
          },
        ],
      },
      { hasCaptureData: true },
    );
    expect(normalized.id).toBe('CAP1');
    expect(normalized.txn_type).toBe('CAPTURE');
    expect(normalized.status).toBe('COMPLETED');
    expect(normalized.reference_id).toBe('REF1');
  });

  test('capture data announced but missing leaves the order fields only', () => {
    const normalized = normalizePaymentData(
      { payment_source: {}, purchase_units: [{ reference_id: 'REF1' }] },
      { hasCaptureData: true },
    );
    expect('id' in normalized).toBe(false);
    expect(normalized.reference_id).toBe('REF1');
  });

  test('a vault notification normalizes to its payment source', () => {
    const normalized = normalizePaymentData(
      {
        id: 'VAULT1',
        customer: { id: 'C1' },
        payment_source: { paypal: { email_address: 'buyer@example.com' } },
      },
      { eventType: 'VAULT.PAYMENT-TOKEN.CREATED', paymentMethodCode: 'paypal' },
    );
    expect(normalized).toEqual({
      event_type: 'VAULT.PAYMENT-TOKEN.CREATED',
      payment_source: {
        paypal: {
          email_address: 'buyer@example.com',
          attributes: { vault: { id: 'VAULT1', customer: { id: 'C1' } } },
        },
      },
    });
  });

  test('an empty purchase unit list raises like Python indexing', () => {
    expect(() => normalizePaymentData({ purchase_units: [] })).toThrow();
  });
});

describe('Python string and float helpers', () => {
  test('code-point length and truncation', () => {
    expect(codePointLength('a😀b')).toBe(3);
    expect(truncateCodePoints('a😀b😀', 2)).toBe('a😀');
    expect(truncateCodePoints('abc', 10)).toBe('abc');
    expect(truncateCodePoints('abc', 0)).toBe('');
  });

  test('pythonFloatStr keeps the float shape', () => {
    expect(pythonFloatStr(23)).toBe('23.0');
    expect(pythonFloatStr(11.5)).toBe('11.5');
    expect(pythonFloatStr(-5)).toBe('-5.0');
    expect(pythonFloatStr(-0)).toBe('-0.0');
  });

  test('floatRepr renders exactly the requested decimals', () => {
    expect(floatRepr(11.5, 2)).toBe('11.50');
    expect(floatRepr(0, 2)).toBe('0.00');
    expect(floatRepr(0.001, 2)).toBe('0.00');
  });
});

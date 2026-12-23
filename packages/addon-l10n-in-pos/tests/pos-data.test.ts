import { describe, expect, test } from 'bun:test';

import {
  accountTaxPosFields,
  joinUrl,
  posBillDomain,
  posConfigQuantitiesSet,
  posOrderLinePosFields,
  posPaymentMethodPosFields,
  posPaymentMethodRead,
  productTemplatePosFields,
  resCompanyPosFields,
} from '@odoo/addon-l10n-in-pos';

describe('POS data field lists', () => {
  test('account.tax always adds the GST tax type (account_tax.py:8-11)', () => {
    expect(accountTaxPosFields(['id'])).toEqual(['id', 'l10n_in_gst_tax_type']);
    expect(accountTaxPosFields([])).toEqual(['l10n_in_gst_tax_type']);
  });

  test('the other models add their field only in India', () => {
    for (const [add, field] of [
      [productTemplatePosFields, 'l10n_in_hsn_code'],
      [resCompanyPosFields, 'l10n_in_gst_registration_type'],
      [posOrderLinePosFields, 'l10n_in_hsn_code'],
      [posPaymentMethodPosFields, 'upi_identifier'],
    ] as const) {
      expect(add(['id'], 'IN')).toEqual(['id', field]);
      expect(add(['id'], 'VN')).toEqual(['id']);
      expect(add(['id'], null)).toEqual(['id']);
    }
  });
});

describe('posConfigQuantitiesSet (pos_config.py:7-8)', () => {
  test('a GST registration type is truthy on its own', () => {
    expect(posConfigQuantitiesSet('regular', false)).toBe(true);
    expect(posConfigQuantitiesSet('composition', false)).toBe(true);
    expect(posConfigQuantitiesSet(null, true)).toBe(true);
    expect(posConfigQuantitiesSet(null, false)).toBe(false);
  });
});

describe('posBillDomain (pos_bill.py:9-15)', () => {
  const base = [['company_id', '=', 1]] as const;

  test('India restricts bills to 1..2000 on top of the base domain', () => {
    expect(posBillDomain(base, 'IN')).toEqual([
      ['company_id', '=', 1],
      ['value', '>=', 1.0],
      ['value', '<=', 2000.0],
    ]);
  });

  test('another country keeps the base domain', () => {
    expect(posBillDomain(base, 'VN')).toBe(base);
  });
});

describe('joinUrl (odoo/tools/urls.py:20-81)', () => {
  test('Odoo docstring examples', () => {
    expect(joinUrl('https://api.example.com/v1/?bar=fiz', '/users/42?bar=bob')).toBe(
      'https://api.example.com/v1/users/42?bar=bob',
    );
    expect(joinUrl('https://example.com/data/', '/?lang=fr')).toBe(
      'https://example.com/data/?lang=fr',
    );
    expect(joinUrl('https://example.com', '/s/1234')).toBe('https://example.com/s/1234');
    expect(joinUrl('https://example.com/foo/', 'bar')).toBe('https://example.com/foo/bar');
  });

  test('an absolute extra must match the base scheme, host and path', () => {
    expect(joinUrl('https://example.com/foo/', 'https://example.com/foo/bar')).toBe(
      'https://example.com/foo/bar',
    );
    expect(() => joinUrl('https://example.com/foo', 'http://8.8.8.8/foo')).toThrow();
    expect(() => joinUrl('https://example.com/foo', 'https://example.com/foobar')).toThrow();
  });

  test('dot segments are refused, even percent-encoded', () => {
    expect(() => joinUrl('https://example.com/foo', '../bar')).toThrow();
    expect(() => joinUrl('https://example.com/foo', '/%2e%2e/bar')).toThrow();
    expect(() => joinUrl('https://example.com/foo', '/%2E%2E/bar')).toThrow();
  });
});

describe('posPaymentMethodRead (pos_payment_method.py:32-38)', () => {
  const records = [
    { id: 1, paymentMethodType: 'bank_qr_code' },
    { id: 2, paymentMethodType: 'cash' },
  ];
  const icons = new Map([
    [
      1,
      [
        { id: 11, localUrl: '/web/content/11' },
        { id: 12, localUrl: '/web/content/12?download=true' },
      ],
    ],
    [2, [{ id: 21, localUrl: '/web/content/21' }]],
  ]);

  test('bank QR methods get absolute icon URLs, others are untouched', () => {
    const result = posPaymentMethodRead(
      records,
      (id) => icons.get(id) ?? [],
      'http://localhost:8069',
    );
    expect(result[0]?._qr_payment_icon_urls).toEqual([
      [11, 'http://localhost:8069/web/content/11'],
      [12, 'http://localhost:8069/web/content/12?download=true'],
    ]);
    expect(result[1]).toEqual({ id: 2, paymentMethodType: 'cash' });
    expect(result[1]).not.toHaveProperty('_qr_payment_icon_urls');
  });

  test('a base URL with a path keeps it', () => {
    const result = posPaymentMethodRead(
      records,
      (id) => icons.get(id) ?? [],
      'https://shop.example.com/pos',
    );
    expect(result[0]?._qr_payment_icon_urls?.[0]).toEqual([
      11,
      'https://shop.example.com/pos/web/content/11',
    ]);
  });

  test('a traversal in an icon URL is refused', () => {
    expect(() =>
      posPaymentMethodRead(
        records,
        () => [{ id: 1, localUrl: '../secret' }],
        'https://example.com/pos',
      ),
    ).toThrow();
  });
});

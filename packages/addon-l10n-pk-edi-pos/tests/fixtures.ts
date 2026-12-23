// Shared plain values of the FBR tests. They mirror the Odoo test records
// (tests/test_l10n_pk_edi_pos.py) without the ORM: a PKR currency, a Pakistani
// company using Odoo's default round_globally, and a 17% GST product.

import type {
  PkCompany,
  PkPosConfig,
  PkPosLine,
  PkPosOrder,
  PkPosPayment,
  PkPosProduct,
  PkTax,
} from '@odoo/addon-l10n-pk-edi-pos';

export const PKR = { id: 1, rounding: 0.01, decimalPlaces: 2 };

/** Odoo's default tax_calculation_rounding_method is round_globally (account/models/company.py:132-135). */
export const COMPANY: PkCompany = { currency: PKR, taxCalculationRoundingMethod: 'round_globally' };

/** The sandbox token of data/l10n_pk_edi_pos_data.xml:3-5. */
export const SANDBOX_TOKEN = '1298b5eb-b252-3d97-8622-a4a69d5bf818';

export function tax(id: number, amount: number, overrides: Partial<PkTax> = {}): PkTax {
  return {
    id,
    sequence: id,
    amount,
    amountType: 'percent',
    includeBaseAmount: false,
    ...overrides,
  };
}

export function furtherTax(id: number, amount: number): PkTax {
  return tax(id, amount, { isFurtherTax: true });
}

export function product(overrides: Partial<PkPosProduct> = {}): PkPosProduct {
  return {
    id: 10,
    displayName: 'PK Product',
    defaultCode: 'PK-001',
    hsCode: '1100.1010',
    listPrice: 100,
    ...overrides,
  };
}

export function line(overrides: Partial<PkPosLine> = {}): PkPosLine {
  const lineProduct = overrides.product ?? product();
  return {
    id: 1,
    product: lineProduct,
    qty: 2,
    priceUnit: lineProduct.listPrice,
    taxes: [tax(1, 17)],
    priceSubtotalIncl: 234,
    ...overrides,
  };
}

export function payment(fbrPaymentCode: '1' | '2' | '6' | null = '1', name = 'Cash'): PkPosPayment {
  return {
    paymentMethod: { id: fbrPaymentCode ? Number(fbrPaymentCode) : 9, name, fbrPaymentCode },
  };
}

export function config(overrides: Partial<PkPosConfig> = {}): PkPosConfig {
  return {
    enabled: true,
    identifier: 110014,
    testIdentifier: 900005,
    token: 'prod-token',
    sandbox: true,
    ...overrides,
  };
}

export function order(overrides: Partial<PkPosOrder> = {}): PkPosOrder {
  return {
    id: 5,
    name: 'POS/0005',
    posReference: 'Order 00005-001',
    dateOrder: new Date('2026-05-01T10:20:30Z'),
    currency: PKR,
    company: COMPANY,
    countryCode: 'PK',
    config: config(),
    lines: [line()],
    payments: [payment('1')],
    amountTotal: 234,
    ...overrides,
  };
}

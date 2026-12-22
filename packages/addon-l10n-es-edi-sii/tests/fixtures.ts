/**
 * Shared values for the SII tests. The tax metadata mirrors the Spanish
 * chart template rows (l10n_es/data/template/account.tax-es_common.csv) that
 * the Odoo tests use.
 */
import type { CurrencyInput } from '@odoo/pkg-tax';

import type { SiiCompany, SiiInvoice, SiiInvoiceLine, SiiPartner, SiiTax } from '../index';

export const EUR: CurrencyInput = { id: 1, rounding: 0.01, decimalPlaces: 2 };
export const USD: CurrencyInput = { id: 2, rounding: 0.01, decimalPlaces: 2 };

export const esPartner = (overrides: Partial<SiiPartner> = {}): SiiPartner => ({
  name: 'partner_b',
  vat: 'ESF35999705',
  hasVat: true,
  countryCode: 'ES',
  ...overrides,
});

export const bePartner = (overrides: Partial<SiiPartner> = {}): SiiPartner => ({
  name: 'partner_a',
  vat: 'BE0477472701',
  hasVat: true,
  countryCode: 'BE',
  ...overrides,
});

export const company = (overrides: Partial<SiiCompany> = {}): SiiCompany => ({
  name: 'Test company',
  vat: 'ES59962470K',
  countryCode: 'ES',
  partner: { name: 'Test company', vat: 'ES59962470K', hasVat: true, countryCode: 'ES' },
  currency: EUR,
  taxCalculationRoundingMethod: 'round_per_line',
  hasVat: true,
  hasSiiCertificate: true,
  taxAgency: 'bizkaia',
  returnPeriodicity: 'monthly',
  ...overrides,
});

/** An account.tax with the fields pkg-tax reads and the SII metadata. */
export function tax(values: Partial<SiiTax> & { id: number; amount: number }): SiiTax {
  return {
    sequence: 1,
    amountType: 'percent',
    includeBaseAmount: false,
    isBaseAffected: true,
    ...values,
  };
}

export function line(
  id: number,
  priceUnit: number,
  taxes: SiiInvoiceLine['taxes'],
  overrides: Partial<SiiInvoiceLine> = {},
): SiiInvoiceLine {
  return {
    id,
    priceUnit,
    quantity: 1,
    taxes,
    currency: EUR,
    rate: 1,
    displayType: 'product',
    ...overrides,
  };
}

export function invoice(overrides: Partial<SiiInvoice> = {}): SiiInvoice {
  return {
    name: 'INV/2019/00001',
    moveType: 'out_invoice',
    date: '2019-01-01',
    invoiceDate: '2019-01-01',
    l10nEsInvoiceType: 'F1',
    company: company(),
    commercialPartner: esPartner(),
    lines: [],
    amountTotalSigned: 0,
    ...overrides,
  };
}

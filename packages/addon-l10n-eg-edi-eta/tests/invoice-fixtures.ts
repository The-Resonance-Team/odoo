// Shared plain-value setup for the ETA invoice tests, replacing the ORM setup
// of odoo-old/addons/l10n_eg_edi_eta/tests/common.py.

import type { EtaInvoiceInput, EtaInvoiceLine, EtaTax } from '@odoo/addon-l10n-eg-edi-eta';

export const EGP = { id: 1, rounding: 0.01, decimalPlaces: 2 };
export const AED = { id: 2, rounding: 0.01, decimalPlaces: 2 };
export const company = { currency: EGP, taxCalculationRoundingMethod: 'round_per_line' as const };

export const vat14: EtaTax = {
  id: 1,
  sequence: 1,
  amount: 14,
  amountType: 'percent',
  includeBaseAmount: false,
  etaCode: 'T1_V009',
};
export const exempt: EtaTax = {
  id: 2,
  sequence: 1,
  amount: 0,
  amountType: 'percent',
  includeBaseAmount: false,
  etaCode: 'T1_V003',
};
export const fixed10: EtaTax = {
  id: 3,
  sequence: 2,
  amount: 10,
  amountType: 'fixed',
  includeBaseAmount: false,
  etaCode: 'T3_TBL02',
};

export const unit = { id: 1, factor: 1 };
export const cm = { id: 2, factor: 0.01 };

export const partnerA = {
  name: 'partner_a',
  street: '12th dec. street',
  city: 'Iswan',
  zip: '33445',
  stateName: 'Cairo',
  countryCode: 'EG',
  buildingNo: '12',
  vat: '123456789',
  commercialCountryCode: 'EG',
  commercialIsCompany: true,
};

export const branch = {
  name: 'branch partner',
  street: '12th dec. street',
  city: 'Iswan',
  zip: '12345',
  stateName: 'Cairo',
  countryCode: 'EG',
  buildingNo: '10',
  vat: '456789123',
  commercialCountryCode: 'EG',
  commercialIsCompany: true,
};

export function line(overrides: Partial<EtaInvoiceLine> = {}): EtaInvoiceLine {
  return {
    id: 1,
    priceUnit: 100,
    quantity: 1,
    discount: 0,
    taxes: [vat14],
    currency: EGP,
    rate: 1,
    balance: 100,
    unitType: 'C62',
    itemCode: '1KGS1TEST',
    internalCode: '',
    description: 'product_a',
    productType: 'consu',
    productWeight: 0.1,
    lineUom: unit,
    productUom: unit,
    ...overrides,
  };
}

export function invoiceInput(overrides: Partial<EtaInvoiceInput> = {}): EtaInvoiceInput {
  return {
    name: 'INV/2022/00001',
    invoiceDate: new Date('2022-03-15T00:00:00Z'),
    deliveryDate: new Date('2022-03-15T00:00:00Z'),
    moveType: 'out_invoice',
    partner: partnerA,
    branch,
    branchIdentifier: '0',
    activityCode: '8121',
    lines: [line()],
    company,
    currencyName: 'EGP',
    companyCurrencyName: 'EGP',
    weightUom: 'kg',
    currencyExchangeRate: 1,
    ...overrides,
  };
}

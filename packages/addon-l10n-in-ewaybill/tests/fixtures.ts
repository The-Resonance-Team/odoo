// Shared plain-data records for the tests. Values follow the Odoo test
// fixtures (l10n_in/tests/common.py, l10n_in_ewaybill/tests/test_ewaybill_json.py)
// unless a test overrides them.
import type { EwaybillLine, EwaybillPartner, TaxDetailMap } from '@odoo/addon-l10n-in-ewaybill';

export function makePartner(overrides: Partial<EwaybillPartner> = {}): EwaybillPartner {
  return {
    id: 1,
    name: 'Partner',
    displayName: 'Partner',
    vat: '24AAGCC7144L6ZE',
    countryCode: 'IN',
    state: { name: 'Gujarat', tin: '24' },
    street: 'Street',
    street2: '',
    city: 'City',
    zip: '360001',
    gstTreatment: 'regular',
    commercialPartnerVat: '24AAGCC7144L6ZE',
    commercialPartnerName: 'Partner',
    ...overrides,
  };
}

/** Default Company, the Indian company partner of the Odoo test setup. */
export const companyPartner = makePartner({
  id: 1,
  name: 'Default Company',
  displayName: 'Default Company',
  vat: '24AAGCC7144L6ZE',
  state: { name: 'Gujarat', tin: '24' },
  street: 'Khodiyar Chowk',
  street2: 'Sala Number 3',
  city: 'Amreli',
  zip: '365220',
  commercialPartnerVat: '24AAGCC7144L6ZE',
  commercialPartnerName: 'Default Company',
});

/** Partner Intra State, the Indian customer of the Odoo test setup. */
export const customerPartner = makePartner({
  id: 2,
  name: 'Partner Intra State',
  displayName: 'Partner Intra State',
  vat: '24ABCPM8965E1ZE',
  state: { name: 'Gujarat', tin: '24' },
  street: 'Karansinhji Rd',
  street2: 'Karanpara',
  city: 'Rajkot',
  zip: '360001',
  commercialPartnerVat: '24ABCPM8965E1ZE',
  commercialPartnerName: 'Partner Intra State',
});

export function makeLine(overrides: Partial<EwaybillLine> = {}): EwaybillLine {
  return {
    productId: 10,
    productName: 'product_a',
    name: 'product_a',
    quantity: 1,
    uomCode: 'UNT',
    hsnCode: '111111',
    balance: 900,
    taxIds: [1],
    displayType: 'product',
    ...overrides,
  };
}

let entryId = 0;

/** One tax detail entry; the id keeps object values distinct. */
export function makeTaxDetail(overrides: {
  rate?: number;
  lineCode?: string;
  taxAmount?: number;
  taxAmountCurrency?: number;
  reverseCharge?: boolean;
}): [string, TaxDetailMap[string]] {
  entryId += 1;
  return [
    `entry-${entryId}`,
    {
      tax: { amount: overrides.rate ?? 0, reverseCharge: overrides.reverseCharge ?? false },
      lineCode: overrides.lineCode ?? 'other',
      taxAmount: overrides.taxAmount ?? 0,
      taxAmountCurrency: overrides.taxAmountCurrency ?? overrides.taxAmount ?? 0,
    },
  ];
}

export function makeTaxDetails(entries: [string, TaxDetailMap[string]][]): TaxDetailMap {
  return Object.fromEntries(entries);
}

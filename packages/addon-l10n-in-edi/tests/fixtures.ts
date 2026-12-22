// Shared plain-data fixtures for the l10n_in_edi port tests. Values mirror
// the Odoo 20 test setup (l10n_in/tests/common.py, l10n_in_edi/tests/test_edi_json.py).
import type {
  EdiInvoiceInput,
  EdiLine,
  EdiLineTaxDetails,
  EdiMove,
  EdiPartner,
  EdiSellerBuyer,
  EdiState,
  EdiTaxDetailEntry,
  EdiTaxDetailMap,
} from '@odoo/addon-l10n-in-edi';

export const stateGj: EdiState = { id: 24, name: 'Gujarat', tin: '24' };
export const stateMh: EdiState = { id: 27, name: 'Maharashtra', tin: '27' };
export const stateOc: EdiState = { id: 99, name: 'Other Country', tin: '96' };

export function makeState(overrides: Partial<EdiState> = {}): EdiState {
  return { ...stateGj, ...overrides };
}

export function makePartner(overrides: Partial<EdiPartner> = {}): EdiPartner {
  return {
    id: 1,
    name: 'Partner',
    displayName: 'Partner',
    street: 'Karansinhji Rd',
    street2: null,
    city: 'Rajkot',
    zip: '360001',
    state: stateGj,
    countryCode: 'IN',
    email: null,
    phone: null,
    vat: '24ABCPM8965E1ZE',
    commercialPartnerName: 'Partner',
    ...overrides,
  };
}

/** Default Company of the Odoo l10n_in test setup. */
export const companyPartner: EdiPartner = makePartner({
  id: 10,
  name: 'Default Company',
  displayName: 'Default Company',
  street: 'Khodiyar Chowk',
  street2: 'Sala Number 3',
  city: 'Amreli',
  zip: '365220',
  vat: '24AAGCC7144L6ZE',
  commercialPartnerName: 'Default Company',
});

/** partner_a: intra-state buyer. */
export const partnerA: EdiPartner = makePartner({
  id: 20,
  name: 'Partner Intra State',
  displayName: 'Partner Intra State',
  street2: 'Karanpara',
  commercialPartnerName: 'Partner Intra State',
});

/** partner_b: inter-state buyer in Maharashtra. */
export const partnerB: EdiPartner = makePartner({
  id: 21,
  name: 'Partner B',
  displayName: 'Partner B',
  street: 'Sangeet Samrat Naushad Ali Rd',
  city: 'Mumbai',
  zip: '400052',
  state: stateMh,
  vat: '27DJMPM8965E1ZE',
  commercialPartnerName: 'Partner B',
});

/** A foreign partner the export flow uses. */
export const foreignPartner: EdiPartner = makePartner({
  id: 30,
  name: 'Foreign Partner',
  displayName: 'Foreign Partner',
  street: '351 Horner Chapel Rd',
  street2: null,
  city: 'Peebles',
  zip: '45660',
  state: null,
  countryCode: 'US',
  vat: null,
  commercialPartnerName: 'Foreign Partner',
});

/** The overseas partner of the Odoo export vector. */
export const overseasPartner: EdiPartner = makePartner({
  id: 31,
  name: 'Overseas',
  displayName: 'Overseas',
  street: 'Block no. 402',
  city: 'Some city',
  zip: '999999',
  state: null,
  countryCode: 'US',
  vat: null,
  commercialPartnerName: 'Overseas',
});

/** The SEZ partner of the Odoo test setup. */
export const sezPartner: EdiPartner = makePartner({
  id: 32,
  name: 'SEZ Partner',
  displayName: 'SEZ Partner',
  street: 'Block no. 402',
  city: 'Some city',
  zip: '500002',
  vat: '36AAAAA1234AAZA',
  commercialPartnerName: 'SEZ Partner',
});

export function makeTaxEntry(
  lineCode: string,
  taxAmount: number,
  options: Partial<Omit<EdiTaxDetailEntry, 'lineCode' | 'taxAmount'>> = {},
): EdiTaxDetailEntry {
  return {
    lineCode,
    taxAmount,
    taxAmountCurrency: taxAmount,
    taxRate: 0,
    isReverseCharge: false,
    ...options,
  };
}

export function makeTaxMap(entries: readonly EdiTaxDetailEntry[]): EdiTaxDetailMap {
  return Object.fromEntries(entries.map((entry, index) => [`entry-${index}`, entry]));
}

export function makeLineTaxDetails(
  entries: readonly EdiTaxDetailEntry[],
  taxAmount: number,
): EdiLineTaxDetails {
  return { taxDetails: makeTaxMap(entries), taxAmount };
}

export function makeLine(overrides: Partial<EdiLine> = {}): EdiLine {
  return {
    name: 'line',
    productName: 'Product',
    label: 'Product',
    quantity: 1,
    discount: 0,
    priceUnit: 1000,
    balance: -1000,
    priceSubtotal: 1000,
    hsnCode: '111111',
    uomCode: 'UNT',
    taxIds: [1],
    displayType: 'product',
    ...overrides,
  };
}

export function makeMove(overrides: Partial<EdiMove> = {}): EdiMove {
  return {
    name: 'INV/18-19/0001',
    moveType: 'out_invoice',
    debitOriginId: null,
    invoiceDate: '2019-01-01',
    currencyName: 'INR',
    gstTreatment: 'regular',
    adjustmentType: null,
    l10nInState: stateGj,
    companyState: stateGj,
    shippingBillNumber: null,
    shippingBillDate: null,
    shippingPortCode: null,
    ...overrides,
  };
}

export function makeSellerBuyer(overrides: Partial<EdiSellerBuyer> = {}): EdiSellerBuyer {
  return {
    sellerDetails: companyPartner,
    dispatchDetails: companyPartner,
    buyerDetails: partnerA,
    shipToDetails: partnerA,
    ...overrides,
  };
}

export interface TaxableInvoiceOptions {
  /** Reverse-move values: out_refund, positive balances, its own name and date. */
  readonly isCreditNote?: boolean;
  /** `l10n_in_adjustment_type` */
  readonly adjustmentType?: string | null;
}

/**
 * The taxable invoice of test_edi_json (test file:14-151): one line at 1000
 * with a 10% discount and 5% GST (2.5% CGST + 2.5% SGST), one at 1000 with 12%
 * GST plus 5% cess and 1.591 non-advalorem cess.
 */
export function taxableInvoiceInput(options: TaxableInvoiceOptions = {}): EdiInvoiceInput {
  const sign = options.isCreditNote ? 1 : -1;
  const line1 = makeLine({
    name: 'product_a',
    productName: 'product_a',
    label: 'product_a',
    discount: 10,
    balance: 900 * sign,
    priceSubtotal: 900,
    taxIds: [1],
  });
  const line2 = makeLine({
    name: 'product_with_cess',
    productName: 'product_with_cess',
    label: 'product_with_cess',
    discount: 10,
    balance: 900 * sign,
    priceSubtotal: 900,
    hsnCode: '333333',
    taxIds: [2],
  });
  return {
    move: makeMove({
      name: options.isCreditNote ? 'RINV/23-24/0001' : 'INV/18-19/0001',
      moveType: options.isCreditNote ? 'out_refund' : 'out_invoice',
      invoiceDate: options.isCreditNote ? '2023-12-25' : '2019-01-01',
      adjustmentType: options.adjustmentType ?? null,
    }),
    sellerBuyer: makeSellerBuyer(),
    taxDetails: {
      baseAmount: 1800,
      baseAmountCurrency: 1800,
      taxAmount: 199.59,
      taxAmountCurrency: 199.59,
      taxDetails: makeTaxMap([
        makeTaxEntry('cgst', 76.5, { taxRate: 2.5 }),
        makeTaxEntry('sgst', 76.5, { taxRate: 2.5 }),
        makeTaxEntry('cess', 45, { taxRate: 5 }),
        makeTaxEntry('cess_non_advol', 1.59),
      ]),
      taxDetailsPerRecord: new Map([
        [
          line1,
          makeLineTaxDetails(
            [
              makeTaxEntry('cgst', 22.5, { taxRate: 2.5 }),
              makeTaxEntry('sgst', 22.5, { taxRate: 2.5 }),
            ],
            45,
          ),
        ],
        [
          line2,
          makeLineTaxDetails(
            [
              makeTaxEntry('cgst', 54, { taxRate: 6 }),
              makeTaxEntry('sgst', 54, { taxRate: 6 }),
              makeTaxEntry('cess', 45, { taxRate: 5 }),
              makeTaxEntry('cess_non_advol', 1.59),
            ],
            154.59,
          ),
        ],
      ]),
    },
    invoiceLines: [line1, line2],
    roundingBalances: [],
  };
}

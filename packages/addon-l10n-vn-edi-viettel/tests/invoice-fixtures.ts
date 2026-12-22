// Shared plain-value fixtures for the SInvoice JSON tests, transcribed from
// odoo-old/addons/l10n_vn_edi_viettel/tests/test_edi.py setUpClass.
import type {
  BuyerInformationInput,
  GeneralInvoiceInfoInput,
  InvoiceJsonInput,
  InvoiceLineInput,
  SellerInformationInput,
  TaxBreakdownGroup,
} from '../index';

export function general(overrides: Partial<GeneralInvoiceInfoInput> = {}): GeneralInvoiceInfoInput {
  return {
    transactionUuid: 'uuid-1',
    templateCode: '1/001',
    invoiceSeries: 'K24TUT',
    issueDate: new Date('2024-01-01T00:00:00Z'),
    currencyName: 'VND',
    paymentState: 'not_paid',
    companyCurrencyName: 'VND',
    invoiceCurrencyRate: 1,
    moveType: 'out_invoice',
    adjustmentType: null,
    reversedEntry: null,
    replacementOrigin: null,
    agreementDocumentName: null,
    agreementDocumentDate: null,
    ...overrides,
  };
}

export function buyer(overrides: Partial<BuyerInformationInput> = {}): BuyerInformationInput {
  return {
    partnerName: 'partner_a',
    commercialPartnerName: 'partner_a',
    commercialPartnerVat: '0100109106-505',
    commercialPartnerPhone: '3825 7670',
    commercialPartnerEmail: 'partner_a@gmail.com',
    addressLine: '121 Hang Bac Street, Hà Nội, Hà Nội Vietnam',
    city: 'Hà Nội',
    stateName: 'Hà Nội',
    countryCode: 'VN',
    partnerBank: null,
    ...overrides,
  };
}

export function seller(overrides: Partial<SellerInformationInput> = {}): SellerInformationInput {
  return {
    companyName: 'company_1_data',
    companyVat: '0100109106-506',
    addressLine: '3 Alley 45 Phan Dinh Phung, Quan Thanh Ward, Hà Nội Vietnam',
    companyPhone: '6266 1275',
    companyEmail: 'test_company@gmail.com',
    stateName: 'Hà Nội',
    countryCode: 'VN',
    website: 'http://test_company.com',
    city: 'Hà Nội',
    partnerBank: null,
    ...overrides,
  };
}

/** res.currency.rounding of the invoice currency; the vectors use exact cents. */
export const ROUNDING = 0.01;

export function invoiceLine(overrides: Partial<InvoiceLineInput> = {}): InvoiceLineInput {
  return {
    displayType: 'product',
    label: 'product_a',
    productCode: 'BN/1035',
    uomName: 'Units',
    priceUnit: 1000,
    quantity: 1,
    priceSubtotal: 1000,
    priceTotal: 1100,
    discount: 0,
    taxAmounts: [10],
    currencyRounding: ROUNDING,
    isDiscountLine: false,
    isDownpaymentLine: false,
    ...overrides,
  };
}

export function taxGroup(overrides: Partial<TaxBreakdownGroup> = {}): TaxBreakdownGroup {
  return { taxPercentage: 10, baseAmountCurrency: 1000, taxAmountCurrency: 100, ...overrides };
}

export function invoiceJson(overrides: Partial<InvoiceJsonInput> = {}): InvoiceJsonInput {
  return {
    general: general(),
    buyer: buyer(),
    seller: seller(),
    lines: [invoiceLine()],
    taxBreakdownGroups: [taxGroup()],
    ...overrides,
  };
}

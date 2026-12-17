import { describe, expect, test } from 'bun:test';

import {
  computeDocumentLineTotal,
  computeGrossSubtotalAndDiscount,
  getAddressNode,
  getFinancialAccountNode,
  getLineDiscountAllowanceChargeNode,
  getLineFixedTaxAllowanceChargeNodes,
  getPartyNode,
  getPintPartnerAddressNode,
  truncateEn16931Address,
  truncateEn16931AllowanceChargeReason,
  truncateEn16931ItemName,
  truncateEn16931Notes,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_edi_ubl_cii/models/.

const address = {
  street: 'Rue 1',
  street2: 'Bte 2',
  city: 'Bruxelles',
  zip: '1000',
  stateName: 'Bruxelles',
  stateCode: 'BRU',
  countryCode: 'BE',
  countryName: 'Belgium',
};

describe('address and party nodes (account_edi_xml_ubl_20.py:614-700)', () => {
  test('every address field maps to its tag', () => {
    expect(getAddressNode(address)).toEqual({
      'cbc:StreetName': { _text: 'Rue 1' },
      'cbc:AdditionalStreetName': { _text: 'Bte 2' },
      'cbc:CityName': { _text: 'Bruxelles' },
      'cbc:PostalZone': { _text: '1000' },
      'cbc:CountrySubentity': { _text: 'Bruxelles' },
      'cbc:CountrySubentityCode': { _text: 'BRU' },
      'cac:Country': {
        'cbc:IdentificationCode': { _text: 'BE' },
        'cbc:Name': { _text: 'Belgium' },
      },
    });
  });

  test('PINT drops the state code and the country name', () => {
    const node = getPintPartnerAddressNode(address);
    expect(node['cbc:CountrySubentityCode']).toBeNull();
    expect((node['cac:Country'] as Record<string, unknown>)['cbc:Name']).toBeNull();
    expect(node['cbc:StreetName']).toEqual({ _text: 'Rue 1' });
  });

  test('the party node adds the tax scheme only with a VAT', () => {
    const party = {
      id: 7,
      name: 'ACME',
      displayName: 'ACME SA',
      address,
      commercialPartner: {
        name: 'ACME',
        displayName: 'ACME SA',
        vat: 'BE0477472701',
        ref: 'R1',
        countryCode: 'BE',
        address,
      },
    };
    expect(getPartyNode({ ...party, hasVat: false })['cac:PartyTaxScheme']).toBeUndefined();
    const withVat = getPartyNode({ ...party, hasVat: true });
    const taxScheme = withVat['cac:PartyTaxScheme'] as Record<string, unknown>;
    expect((taxScheme['cac:TaxScheme'] as Record<string, unknown>)['cbc:ID']).toEqual({
      _text: 'VAT',
    });
  });

  test('a VAT without an alphabetic country prefix is NOT_EU_VAT', () => {
    const party = {
      address,
      hasVat: true,
      commercialPartner: {
        vat: '0477472701',
        countryCode: 'BE',
        address,
      },
    };
    const node = getPartyNode(party);
    const taxScheme = node['cac:PartyTaxScheme'] as Record<string, unknown>;
    expect((taxScheme['cac:TaxScheme'] as Record<string, unknown>)['cbc:ID']).toEqual({
      _text: 'NOT_EU_VAT',
    });
  });

  test('the financial account strips spaces and needs a BIC for the branch', () => {
    expect(getFinancialAccountNode({ accountNumber: 'BE68 5390 0754 7034' })).toEqual({
      'cbc:ID': { _text: 'BE68539007547034' },
      'cac:FinancialInstitutionBranch': null,
    });
    const withBic = getFinancialAccountNode({
      accountNumber: 'BE68 5390 0754 7034',
      bankBic: 'GEBABEBB',
      bankName: 'BNP',
      address,
    });
    expect(withBic['cac:FinancialInstitutionBranch']).toBeDefined();
  });
});

describe('EN16931 length caps (account_edi_ubl_cen_en16931.py:15-69)', () => {
  test('notes are capped at 1024 characters', () => {
    expect(truncateEn16931Notes(['a'.repeat(1100), 'short'])[0]).toHaveLength(1024);
    expect(truncateEn16931Notes(['a'.repeat(1100), 'short'])[1]).toBe('short');
  });

  test('address lines are capped at 255 and the zip at 10', () => {
    const result = truncateEn16931Address({
      street: 's'.repeat(300),
      street2: 's'.repeat(300),
      city: 'c'.repeat(300),
      stateName: 'n'.repeat(300),
      zip: 'z'.repeat(12),
    });
    expect(result.street).toHaveLength(255);
    expect(result.street2).toHaveLength(255);
    expect(result.city).toHaveLength(255);
    expect(result.stateName).toHaveLength(255);
    expect(result.zip).toHaveLength(10);
    expect(truncateEn16931Address({ street: null }).street).toBeNull();
  });

  test('item name and allowance reason caps', () => {
    expect(truncateEn16931ItemName('i'.repeat(300))).toHaveLength(255);
    expect(truncateEn16931AllowanceChargeReason('r'.repeat(1100))).toHaveLength(1024);
  });
});

describe('document line amounts (account_edi_xml_ubl_20.py:904-1061)', () => {
  test('fixed taxes join the total only when kept by the grouping function', () => {
    const input = {
      totalExcluded: 100,
      totalExcludedCurrency: 110,
      deltaTotalExcluded: 1,
      deltaTotalExcludedCurrency: 2,
      fixedTaxesAsAllowanceCharges: true,
      fixedTaxes: [
        { amountType: 'fixed', amount: 5, amountCurrency: 6, includedInTotal: true },
        { amountType: 'fixed', amount: 7, amountCurrency: 8, includedInTotal: false },
        { amountType: 'percent', amount: 9, amountCurrency: 10, includedInTotal: true },
      ],
    };
    expect(computeDocumentLineTotal(input)).toEqual({
      totalFixedTaxes: 5,
      totalFixedTaxesCurrency: 6,
      totalExcluded: 106,
      totalExcludedCurrency: 118,
    });
    expect(
      computeDocumentLineTotal({ ...input, fixedTaxesAsAllowanceCharges: false }).totalFixedTaxes,
    ).toBe(0);
  });

  test('gross subtotal divides the excluded total back by the discount factor', () => {
    const result = computeGrossSubtotalAndDiscount({
      rawTotalExcluded: 90,
      rawTotalExcludedCurrency: 90,
      totalExcluded: 90,
      totalExcludedCurrency: 90,
      recyclingContributionTaxes: [],
      discount: 10,
      priceUnit: 100,
      quantity: 1,
      rate: 1,
      companyCurrency: { rounding: 0.01, decimalPlaces: 2 },
      currency: { rounding: 0.01, decimalPlaces: 2 },
    });
    expect(result.grossSubtotal).toBe(100);
    expect(result.discountAmount).toBe(10);
    expect(result.grossPriceUnit).toBe(100);
  });

  test('recycling contribution taxes are removed before the gross subtotal', () => {
    const result = computeGrossSubtotalAndDiscount({
      rawTotalExcluded: 100,
      rawTotalExcludedCurrency: 100,
      totalExcluded: 100,
      totalExcludedCurrency: 100,
      recyclingContributionTaxes: [
        { rawTaxAmount: 5, rawTaxAmountCurrency: 5, taxAmount: 5, taxAmountCurrency: 5 },
      ],
      discount: 0,
      priceUnit: 95,
      quantity: 1,
      rate: 1,
      companyCurrency: { rounding: 0.01, decimalPlaces: 2 },
      currency: { rounding: 0.01, decimalPlaces: 2 },
    });
    expect(result.grossSubtotal).toBe(95);
    expect(result.discountAmount).toBe(0);
  });

  test('a 100% discount falls back on the raw price and quantity', () => {
    const result = computeGrossSubtotalAndDiscount({
      rawTotalExcluded: 0,
      rawTotalExcludedCurrency: 0,
      totalExcluded: 0,
      totalExcludedCurrency: 0,
      recyclingContributionTaxes: [],
      discount: 100,
      priceUnit: 10,
      quantity: 3,
      rate: 2,
      companyCurrency: { rounding: 0.01, decimalPlaces: 2 },
      currency: { rounding: 0.01, decimalPlaces: 2 },
    });
    expect(result.grossSubtotal).toBe(15);
    expect(result.grossPriceUnit).toBe(5);
  });

  test('a zero discount amount has no allowance node', () => {
    expect(
      getLineDiscountAllowanceChargeNode({ discountAmount: 0, currencyDecimalPlaces: 2 }),
    ).toBeNull();
  });

  test('a positive discount is an allowance, a negative one a charge', () => {
    expect(
      getLineDiscountAllowanceChargeNode({ discountAmount: 5, currencyDecimalPlaces: 2 }),
    ).toEqual({
      'cbc:ChargeIndicator': { _text: 'false' },
      'cbc:AllowanceChargeReasonCode': { _text: '95' },
      'cbc:Amount': { _text: '5.00', currencyID: undefined },
    });
    expect(
      getLineDiscountAllowanceChargeNode({ discountAmount: -5, currencyDecimalPlaces: 2 })?.[
        'cbc:ChargeIndicator'
      ],
    ).toEqual({ _text: 'true' });
  });

  test('fixed tax nodes are charges when positive and allowances when negative', () => {
    const nodes = getLineFixedTaxAllowanceChargeNodes([
      { taxName: 'Vidange', taxAmount: 2, currencyDecimalPlaces: 2 },
      { taxName: 'Vidange', taxAmount: -2, currencyDecimalPlaces: 2 },
    ]);
    expect(nodes[0]?.['cbc:ChargeIndicator']).toEqual({ _text: 'true' });
    expect(nodes[0]?.['cbc:AllowanceChargeReasonCode']).toEqual({ _text: 'AEO' });
    expect(nodes[1]?.['cbc:ChargeIndicator']).toEqual({ _text: 'false' });
    expect(nodes[1]?.['cbc:AllowanceChargeReasonCode']).toEqual({ _text: '100' });
    expect(nodes[1]?.['cbc:Amount']).toEqual({ _text: '2.00', currencyID: undefined });
  });
});

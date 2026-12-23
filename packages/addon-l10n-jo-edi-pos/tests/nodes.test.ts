import { describe, expect, test } from 'bun:test';

import {
  joPosAddressNode,
  joPosAllowanceChargeNode,
  joPosCustomerContactNode,
  joPosLineId,
  joPosLineIdNode,
  joPosLineItemNode,
  joPosLinePriceNode,
  joPosLineQuantityUnitCode,
  joPosMonetaryTotalNode,
  joPosPartyNode,
  joPosPaymentMeansNode,
  joPosSellerSupplierPartyNode,
  type JoPosPartnerRef,
} from '@odoo/addon-l10n-jo-edi-pos';

// Ported from odoo-old/addons/l10n_jo_edi_pos/models/pos_edi_ubl_21_jo.py
// (Odoo 20 @ 67611077d3ee).

const partnerJo: JoPosPartnerRef = {
  vat: '123456',
  countryCode: 'JO',
  name: 'Jordan Customer',
  zip: '11118',
  stateCode: 'JO-AM',
};

describe('POS party nodes (pos_edi_ubl_21_jo.py:194-249)', () => {
  test('a Jordan customer identifies itself by VAT with scheme TN', () => {
    const party = joPosPartyNode({ partner: partnerJo, role: 'customer' });
    expect(party['cac:PartyIdentification']).toEqual({
      'cbc:ID': { _text: '123456', schemeID: 'TN' },
    });
    expect(party['cac:PartyTaxScheme']).toEqual({
      'cbc:CompanyID': { _text: '123456' },
      'cac:TaxScheme': { 'cbc:ID': { _text: 'VAT' } },
    });
    expect(party['cac:PartyLegalEntity']).toEqual({
      'cbc:RegistrationName': { _text: 'Jordan Customer' },
    });
    expect(party['cac:PostalAddress']).toEqual({
      'cbc:PostalZone': { _text: '11118' },
      'cbc:CountrySubentityCode': { _text: 'JO-AM' },
      'cac:Country': { 'cbc:IdentificationCode': { _text: 'JO' } },
    });
  });

  test('a non-Jordan customer uses scheme PN', () => {
    const party = joPosPartyNode({
      partner: { ...partnerJo, countryCode: 'US' },
      role: 'customer',
    });
    expect(party['cac:PartyIdentification']).toEqual({
      'cbc:ID': { _text: '123456', schemeID: 'PN' },
    });
  });

  test('a supplier has no PartyIdentification', () => {
    expect(
      joPosPartyNode({ partner: partnerJo, role: 'supplier' })['cac:PartyIdentification'],
    ).toBeNull();
    expect(joPosPartyNode({ partner: partnerJo })['cac:PartyIdentification']).toBeNull();
  });

  test('an empty country and state stay empty', () => {
    expect(joPosAddressNode({ zip: null, stateCode: null, countryCode: null })).toEqual({
      'cbc:PostalZone': { _text: null },
      'cbc:CountrySubentityCode': { _text: null },
      'cac:Country': { 'cbc:IdentificationCode': { _text: null } },
    });
  });

  test('the customer contact phone is sanitized', () => {
    expect(joPosCustomerContactNode('+962 795-5585-949')).toEqual({
      'cac:AccountingContact': { 'cbc:Telephone': { _text: '9627955585949' } },
    });
  });

  test('the seller party reports the income source sequence', () => {
    expect(joPosSellerSupplierPartyNode('16683693')).toEqual({
      'cac:SellerSupplierParty': {
        'cac:Party': {
          'cac:PartyIdentification': { 'cbc:ID': { _text: '16683693' } },
        },
      },
    });
  });
});

describe('POS payment means (pos_edi_ubl_21_jo.py:211-216)', () => {
  test('only a refund gets PaymentMeans', () => {
    expect(joPosPaymentMeansNode({ isRefund: false, returnReason: null })).toBeNull();
    expect(
      joPosPaymentMeansNode({
        isRefund: true,
        returnReason: 'Reversal of: EIN00017, change price',
      }),
    ).toEqual({
      'cac:PaymentMeans': {
        'cbc:PaymentMeansCode': { listID: 'UN/ECE 4461', _text: 10 },
        'cbc:InstructionNote': { _text: 'Reversal of: EIN00017, change price' },
      },
    });
  });
});

describe('POS allowance charge and monetary totals (pos_edi_ubl_21_jo.py:251-293)', () => {
  test('the document allowance charge recaps the discounts', () => {
    expect(joPosAllowanceChargeNode({ discountAmount: 100, currencyName: 'JO' })).toEqual({
      'cac:AllowanceCharge': {
        'cbc:ChargeIndicator': { _text: 'false' },
        'cbc:AllowanceChargeReason': { _text: 'discount' },
        'cbc:Amount': { _text: '100.000', currencyID: 'JO' },
      },
    });
  });

  test('the tax-exclusive amount adds the discount back', () => {
    const node = joPosMonetaryTotalNode({
      taxExclusiveAmount: 900,
      discountAmount: 100,
      taxInclusiveAmount: 990,
      isRefund: false,
      isSales: false,
      currencyName: 'JO',
    });
    expect(node['cac:LegalMonetaryTotal']).toEqual({
      'cbc:TaxExclusiveAmount': { _text: '1000.000', currencyID: 'JO' },
      'cbc:TaxInclusiveAmount': { _text: '990.000', currencyID: 'JO' },
      'cbc:AllowanceTotalAmount': { _text: '100.000', currencyID: 'JO' },
      'cbc:PrepaidAmount': null,
      'cbc:PayableAmount': { _text: '990.000', currencyID: 'JO' },
    });
  });

  test('a sales refund prepays zero', () => {
    const node = joPosMonetaryTotalNode({
      taxExclusiveAmount: 100,
      discountAmount: 0,
      taxInclusiveAmount: 100,
      isRefund: true,
      isSales: true,
      currencyName: 'JO',
      monetaryTotalTag: 'cac:RequestedMonetaryTotal',
    });
    expect(node['cac:RequestedMonetaryTotal']).toMatchObject({
      'cbc:PrepaidAmount': { _text: '0.000', currencyID: 'JO' },
    });
    expect(node['cac:LegalMonetaryTotal']).toBeUndefined();
  });

  test('a non-sales refund has no PrepaidAmount', () => {
    const node = joPosMonetaryTotalNode({
      taxExclusiveAmount: 100,
      discountAmount: 0,
      taxInclusiveAmount: 100,
      isRefund: true,
      isSales: false,
      currencyName: 'JO',
    });
    expect(node['cac:LegalMonetaryTotal']).toMatchObject({ 'cbc:PrepaidAmount': null });
  });
});

describe('POS line nodes (pos_edi_ubl_21_jo.py:307-323, 396-419)', () => {
  test('the line id is the matched EDI id or the line index', () => {
    expect(joPosLineId({ 1: 4 }, 1)).toBe(4);
    expect(joPosLineId({ 1: 4 }, 2)).toBe(2);
    expect(joPosLineIdNode({ 1: 4 }, 2)).toEqual({ 'cbc:ID': { _text: 2 } });
  });

  test('quantities are in pieces', () => {
    expect(joPosLineQuantityUnitCode()).toBe('PCE');
  });

  test('the item is the product name', () => {
    expect(joPosLineItemNode('Product A')).toEqual({
      'cac:Item': { 'cbc:Name': { _text: 'Product A' } },
    });
  });

  test('the price carries the gross unit price and the absolute discount', () => {
    expect(
      joPosLinePriceNode({
        grossPriceUnitCurrency: 10,
        discountAmountCurrency: -100,
        currencyName: 'JO',
      }),
    ).toEqual({
      'cac:Price': {
        'cbc:PriceAmount': { _text: '10.000', currencyID: 'JO' },
        'cac:AllowanceCharge': {
          'cbc:ChargeIndicator': { _text: 'false' },
          'cbc:AllowanceChargeReason': { _text: 'DISCOUNT' },
          'cbc:Amount': { _text: '100.000', currencyID: 'JO' },
        },
      },
    });
  });
});

// Odoo 20 source: odoo-old/addons/sale_edi_ubl/models/sale_edi_xml_ubl_bis3.py
// (_add_sale_order_config_vals :78-102, _add_sale_order_header_nodes :123-139,
// _ubl_get_delivery_node_from_delivery_address :157-162,
// _add_sale_order_delivery_nodes :164-175, _add_sale_order_payment_terms_nodes
// :177-182, _ubl_add_legal_monetary_total_line_extension_amount_node :213-224,
// _add_sale_order_line_nodes :236-258,
// _ubl_get_line_allowance_charge_discount_node :311-318). The header and total
// expectations come from tests/data/test_so_edi.xml at the pin.
import { describe, expect, test } from 'bun:test';

import {
  SALE_ORDER_CUSTOMIZATION_ID,
  SALE_ORDER_DOCUMENT_TYPE,
  SALE_ORDER_FIXED_TAXES_AS_ALLOWANCE_CHARGES,
  SALE_ORDER_ORDER_TYPE_CODE,
  SALE_ORDER_PROFILE_ID,
  SALE_ORDER_USE_COMPANY_CURRENCY,
  collapseSaleOrderDeliveryNodes,
  computeLineExtensionAmountTotal,
  computeSaleOrderConfigVals,
  getSaleLineAllowanceChargeDiscountNode,
  getSaleOrderDeliveryNode,
  getSaleOrderHeaderNode,
  getSaleOrderPaymentTermsNode,
  indexSaleOrderLines,
  selectPartnerShipping,
} from '../index';

describe('selectPartnerShipping and the sale order config values', () => {
  const addresses = {
    partnerShippingId: 3,
    customerDeliveryAddressIds: [4, 5],
    customerId: 2,
  };

  test('the order shipping partner wins', () => {
    expect(selectPartnerShipping(addresses)).toBe(3);
  });

  test('the first customer delivery address is the fallback', () => {
    expect(selectPartnerShipping({ ...addresses, partnerShippingId: null })).toBe(4);
  });

  test('the customer is the last fallback', () => {
    expect(
      selectPartnerShipping({
        partnerShippingId: null,
        customerDeliveryAddressIds: [],
        customerId: 2,
      }),
    ).toBe(2);
  });

  test('_add_sale_order_config_vals fixes the document flags', () => {
    expect(
      computeSaleOrderConfigVals({
        ...addresses,
        supplierId: 1,
        companyId: 6,
        currencyId: 7,
        companyCurrencyId: 8,
      }),
    ).toEqual({
      document_type: 'order',
      supplier: 1,
      customer: 2,
      partner_shipping: 3,
      company: 6,
      currency_id: 7,
      company_currency_id: 8,
      use_company_currency: false,
      fixed_taxes_as_allowance_charges: true,
    });
    expect(SALE_ORDER_DOCUMENT_TYPE).toBe('order');
    expect(SALE_ORDER_USE_COMPANY_CURRENCY).toBe(false);
    expect(SALE_ORDER_FIXED_TAXES_AS_ALLOWANCE_CHARGES).toBe(true);
  });
});

describe('getSaleOrderHeaderNode (_add_sale_order_header_nodes)', () => {
  const header = getSaleOrderHeaderNode({
    name: 'My SO',
    issueDate: '2026-01-05',
    currencyName: 'USD',
    validityDate: '2026-02-05',
    clientOrderRef: 'PO/1234',
  });

  test('the Peppol order ids and type code match the fixture', () => {
    expect(header['cbc:CustomizationID']).toEqual({
      _text: 'urn:fdc:peppol.eu:poacc:trns:order:3',
    });
    expect(header['cbc:ProfileID']).toEqual({
      _text: 'urn:fdc:peppol.eu:poacc:bis:ordering:3',
    });
    expect(header['cbc:OrderTypeCode']).toEqual({ _text: '220' });
    expect(SALE_ORDER_CUSTOMIZATION_ID).toBe('urn:fdc:peppol.eu:poacc:trns:order:3');
    expect(SALE_ORDER_PROFILE_ID).toBe('urn:fdc:peppol.eu:poacc:bis:ordering:3');
    expect(SALE_ORDER_ORDER_TYPE_CODE).toBe('220');
  });

  test('the order values land in their nodes', () => {
    expect(header['cbc:ID']).toEqual({ _text: 'My SO' });
    expect(header['cbc:IssueDate']).toEqual({ _text: '2026-01-05' });
    expect(header['cbc:DocumentCurrencyCode']).toEqual({ _text: 'USD' });
    expect(header['cac:ValidityPeriod']).toEqual({
      'cbc:EndDate': { _text: '2026-02-05' },
    });
    expect(header['cac:OriginatorDocumentReference']).toEqual({
      'cbc:ID': { _text: 'PO/1234' },
    });
  });

  test('the note node exists only with a note', () => {
    expect(header['cbc:Note']).toBeNull();
    expect(
      getSaleOrderHeaderNode({
        name: 'My SO',
        issueDate: '2026-01-05',
        note: 'Deliver before noon',
        currencyName: 'USD',
        validityDate: '2026-02-05',
        clientOrderRef: 'PO/1234',
      })['cbc:Note'],
    ).toEqual({ _text: 'Deliver before noon' });
  });
});

describe('payment terms and delivery', () => {
  test('_add_sale_order_payment_terms_nodes uses the payment term name', () => {
    expect(getSaleOrderPaymentTermsNode('Immediate Payment')).toEqual({
      'cac:PaymentTerms': { 'cbc:Note': { _text: 'Immediate Payment' } },
    });
    expect(getSaleOrderPaymentTermsNode(null)).toBeNull();
    expect(getSaleOrderPaymentTermsNode('')).toBeNull();
  });

  test('the delivery node drops the actual date and the location', () => {
    expect(
      getSaleOrderDeliveryNode({
        'cbc:ActualDeliveryDate': { _text: '2026-01-05' },
        'cac:DeliveryLocation': { 'cbc:ID': { _text: 'LOC' } },
        'cac:DeliveryParty': { 'cac:PartyName': { 'cbc:Name': { _text: 'partner_a' } } },
      }),
    ).toEqual({
      'cbc:ActualDeliveryDate': null,
      'cac:DeliveryLocation': null,
      'cac:DeliveryParty': { 'cac:PartyName': { 'cbc:Name': { _text: 'partner_a' } } },
    });
  });

  test('the retro-compatibility keeps the first delivery node', () => {
    const node = { 'cac:DeliveryParty': { 'cac:PartyName': {} } };
    expect(collapseSaleOrderDeliveryNodes([node])).toEqual(node);
    expect(collapseSaleOrderDeliveryNodes([])).toEqual([]);
    expect(collapseSaleOrderDeliveryNodes(node)).toEqual(node);
  });
});

describe('line values and totals', () => {
  test('the line extension total is the fixture sum of the order lines', () => {
    const total = computeLineExtensionAmountTotal(
      [
        { 'cac:LineItem': { 'cbc:LineExtensionAmount': { _text: 450 } } },
        { 'cac:LineItem': { 'cbc:LineExtensionAmount': { _text: 10 } } },
      ],
      { name: 'USD', decimalPlaces: 2 },
    );
    expect(total.currencyID).toBe('USD');
    expect(total._text.toString()).toBe('460.00');
  });

  test('no order line totals zero at the currency precision', () => {
    const total = computeLineExtensionAmountTotal([], { name: 'EUR', decimalPlaces: 2 });
    expect(total.currencyID).toBe('EUR');
    expect(total._text.toString()).toBe('0.00');
  });

  test('the order lines are numbered from one', () => {
    expect(indexSaleOrderLines(['first', 'second'])).toEqual([
      { lineIdx: 1, baseLine: 'first' },
      { lineIdx: 2, baseLine: 'second' },
    ]);
  });

  test('a discount allowance charge drops reason, multiplier and base amount', () => {
    expect(
      getSaleLineAllowanceChargeDiscountNode({
        'cbc:ChargeIndicator': { _text: false },
        'cbc:AllowanceChargeReasonCode': { _text: '95' },
        'cbc:Amount': { _text: 50, currencyID: 'USD' },
        'cbc:AllowanceChargeReason': { _text: 'Discount' },
        'cbc:MultiplierFactorNumeric': { _text: 10 },
        'cbc:BaseAmount': { _text: 500, currencyID: 'USD' },
      }),
    ).toEqual({
      'cbc:ChargeIndicator': { _text: false },
      'cbc:AllowanceChargeReasonCode': { _text: '95' },
      'cbc:Amount': { _text: 50, currencyID: 'USD' },
      'cbc:AllowanceChargeReason': null,
      'cbc:MultiplierFactorNumeric': null,
      'cbc:BaseAmount': null,
    });
  });
});

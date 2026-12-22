import { describe, expect, test } from 'bun:test';

import {
  computeIsEditable,
  getBillingPartner,
  getDocumentDetails,
  getSellerBuyerDetails,
  isInboundMoveType,
  isIncoming,
  isOutboundMoveType,
  isPurchaseDocumentType,
  supplyType,
  type EwaybillMove,
} from '@odoo/addon-l10n-in-ewaybill';

import { companyPartner, customerPartner, makePartner } from './fixtures';

function makeMove(overrides: Partial<EwaybillMove> = {}): EwaybillMove {
  return {
    id: 1,
    name: 'INV/18-19/0001',
    ref: 'Vendor Ref',
    moveType: 'out_invoice',
    state: 'posted',
    date: '2019-01-01',
    partner: customerPartner,
    partnerShipping: null,
    companyPartner,
    gstTreatment: 'regular',
    warehouseAddress: null,
    ...overrides,
  };
}

describe('move type predicates', () => {
  test('mirror account.move is_inbound/is_outbound/is_purchase_document', () => {
    expect(isInboundMoveType('out_invoice')).toBe(true);
    expect(isInboundMoveType('in_invoice')).toBe(false);
    expect(isOutboundMoveType('in_invoice')).toBe(true);
    expect(isOutboundMoveType('out_invoice')).toBe(false);
    expect(isInboundMoveType('out_receipt')).toBe(true);
    expect(isInboundMoveType('out_receipt', false)).toBe(false);
    expect(isPurchaseDocumentType('in_invoice')).toBe(true);
    expect(isPurchaseDocumentType('in_receipt')).toBe(false);
    expect(isPurchaseDocumentType('in_receipt', true)).toBe(true);
  });

  test('incoming is the outbound move type and supply type follows it', () => {
    expect(isIncoming({ moveType: 'in_invoice' })).toBe(true);
    expect(isIncoming({ moveType: 'out_invoice' })).toBe(false);
    expect(supplyType({ moveType: 'in_invoice' })).toBe('I');
    expect(supplyType({ moveType: 'out_invoice' })).toBe('O');
  });
});

describe('getDocumentDetails', () => {
  test('purchase documents use ref, falling back to name; others use name', () => {
    expect(getDocumentDetails(makeMove({ moveType: 'in_invoice' }))).toEqual({
      documentNumber: 'Vendor Ref',
      documentDate: '2019-01-01',
    });
    expect(getDocumentDetails(makeMove({ moveType: 'in_invoice', ref: null }))).toEqual({
      documentNumber: 'INV/18-19/0001',
      documentDate: '2019-01-01',
    });
    expect(getDocumentDetails(makeMove())).toEqual({
      documentNumber: 'INV/18-19/0001',
      documentDate: '2019-01-01',
    });
  });
});

describe('getSellerBuyerDetails', () => {
  test('an outbound move (vendor bill) has the vendor as seller and the company as buyer', () => {
    const vendor = makePartner({ id: 5, name: 'Vendor' });
    const details = getSellerBuyerDetails(
      makeMove({
        moveType: 'in_invoice',
        partner: vendor,
        partnerShipping: makePartner({ id: 6 }),
      }),
    );
    expect(details.sellerDetails.id).toBe(5);
    expect(details.dispatchDetails.id).toBe(6);
    expect(details.buyerDetails.id).toBe(companyPartner.id);
    expect(details.shipToDetails.id).toBe(companyPartner.id);
  });

  test('a sale move has the company as seller and the customer as buyer', () => {
    const details = getSellerBuyerDetails(makeMove());
    expect(details.sellerDetails.id).toBe(companyPartner.id);
    expect(details.dispatchDetails.id).toBe(companyPartner.id);
    expect(details.buyerDetails.id).toBe(customerPartner.id);
    expect(details.shipToDetails.id).toBe(customerPartner.id);
  });

  test('the warehouse address replaces the dispatch/company partner', () => {
    const warehouse = makePartner({ id: 9, name: 'Warehouse' });
    expect(
      getSellerBuyerDetails(makeMove({ warehouseAddress: warehouse })).dispatchDetails.id,
    ).toBe(9);
    expect(
      getSellerBuyerDetails(makeMove({ moveType: 'in_invoice', warehouseAddress: warehouse }))
        .shipToDetails.id,
    ).toBe(9);
  });
});

describe('getBillingPartner', () => {
  test('bill-from for incoming, bill-to otherwise', () => {
    const from = makePartner({ id: 1 });
    const to = makePartner({ id: 2 });
    expect(
      getBillingPartner({ isIncoming: true, partnerBillFrom: from, partnerBillTo: to }).id,
    ).toBe(1);
    expect(
      getBillingPartner({ isIncoming: false, partnerBillFrom: from, partnerBillTo: to }).id,
    ).toBe(2);
  });
});

describe('computeIsEditable', () => {
  test('an invoice fixes the bill partners and edits the shipping partners', () => {
    expect(computeIsEditable({ hasAccountMove: true, isIncoming: false })).toEqual({
      isBillToEditable: false,
      isBillFromEditable: false,
      isShipFromEditable: true,
      isShipToEditable: true,
    });
  });

  test('without a move the incoming direction decides', () => {
    expect(computeIsEditable({ hasAccountMove: false, isIncoming: false })).toEqual({
      isBillToEditable: true,
      isBillFromEditable: false,
      isShipFromEditable: true,
      isShipToEditable: false,
    });
    expect(computeIsEditable({ hasAccountMove: false, isIncoming: true })).toEqual({
      isBillToEditable: false,
      isBillFromEditable: true,
      isShipFromEditable: false,
      isShipToEditable: true,
    });
  });
});

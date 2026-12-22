import { describe, expect, test } from 'bun:test';

import {
  EWAYBILL_DEPENDENCIES,
  computeEwaybillFiscalPosition,
  ewaybillCompany,
  ewaybillDisplayName,
  ewaybillDocumentDetails,
  isIncomingEwaybill,
  sellerBuyerDetails,
} from '@odoo/addon-l10n-in-ewaybill-stock';

const pick = { name: 'WH/OUT/0001', dateDone: '2024-04-26 10:00:00' };
const saleMove = {
  name: 'INV/2024/0001',
  ref: 'PO-1',
  date: '2024-04-26',
  isPurchaseDocument: false,
};
const purchaseMove = { ...saleMove, isPurchaseDocument: true };

describe('ewaybillDocumentDetails', () => {
  test('a picking uses its name and date_done', () => {
    expect(ewaybillDocumentDetails({ picking: pick, accountMove: saleMove })).toEqual({
      documentNumber: 'WH/OUT/0001',
      documentDate: '2024-04-26 10:00:00',
    });
  });

  test('a purchase move uses ref, falling back to name', () => {
    expect(ewaybillDocumentDetails({ picking: null, accountMove: purchaseMove })).toEqual({
      documentNumber: 'PO-1',
      documentDate: '2024-04-26',
    });
    expect(
      ewaybillDocumentDetails({ picking: null, accountMove: { ...purchaseMove, ref: null } }),
    ).toEqual({ documentNumber: 'INV/2024/0001', documentDate: '2024-04-26' });
  });

  test('a non-purchase move uses name', () => {
    expect(ewaybillDocumentDetails({ picking: null, accountMove: saleMove })).toEqual({
      documentNumber: 'INV/2024/0001',
      documentDate: '2024-04-26',
    });
  });

  test('no document yields empty details', () => {
    expect(ewaybillDocumentDetails({ picking: null, accountMove: null })).toEqual({
      documentNumber: null,
      documentDate: null,
    });
  });
});

describe('ewaybillCompany', () => {
  const company = (id: number) => ({ id });

  test('the picking company wins, then the account move company', () => {
    expect(
      ewaybillCompany({ picking: { company: company(1) }, accountMove: { company: company(2) } }),
    ).toEqual(company(1));
    expect(ewaybillCompany({ picking: null, accountMove: { company: company(2) } })).toEqual(
      company(2),
    );
    expect(ewaybillCompany({ picking: null, accountMove: null })).toBeNull();
  });
});

describe('isIncomingEwaybill', () => {
  test('a picking is incoming only for the incoming operation type', () => {
    expect(isIncomingEwaybill({ pickingTypeCode: 'incoming' })).toBe(true);
    expect(isIncomingEwaybill({ pickingTypeCode: 'outgoing' })).toBe(false);
    expect(isIncomingEwaybill({ pickingTypeCode: 'internal' })).toBe(false);
  });

  test('without a picking the base account move rule applies (outbound is incoming)', () => {
    expect(isIncomingEwaybill({ pickingTypeCode: null, accountMoveIsOutbound: true })).toBe(true);
    expect(isIncomingEwaybill({ pickingTypeCode: null, accountMoveIsOutbound: false })).toBe(false);
    expect(isIncomingEwaybill({ pickingTypeCode: null })).toBe(false);
  });
});

describe('sellerBuyerDetails', () => {
  const partner = { id: 1, name: 'Partner' };
  const company = { id: 2, name: 'Company' };
  const warehouse = { id: 3, name: 'Warehouse' };
  const invoice = { id: 4, name: 'Invoice Partner' };
  const dropship = { id: 5, name: 'Dropship Destination' };

  const base = {
    partner,
    companyPartner: company,
    warehousePartner: warehouse,
    invoicePartner: null,
    dropshipDestination: null,
  };

  test('an incoming transfer buys into the company and ships to the warehouse', () => {
    expect(sellerBuyerDetails({ ...base, isIncoming: true, pickingTypeCode: 'incoming' })).toEqual({
      sellerDetails: partner,
      dispatchDetails: partner,
      buyerDetails: company,
      shipToDetails: warehouse,
    });
  });

  test('an outgoing transfer sells from the company and warehouse', () => {
    expect(sellerBuyerDetails({ ...base, isIncoming: false, pickingTypeCode: 'outgoing' })).toEqual(
      {
        sellerDetails: company,
        dispatchDetails: warehouse,
        buyerDetails: partner,
        shipToDetails: partner,
      },
    );
  });

  test('an outgoing transfer prefers the invoice partner as buyer', () => {
    expect(
      sellerBuyerDetails({
        ...base,
        invoicePartner: invoice,
        isIncoming: false,
        pickingTypeCode: 'outgoing',
      }).buyerDetails,
    ).toEqual(invoice);
  });

  test('a dropship transfer swaps ship-to and dispatch when a destination exists', () => {
    expect(
      sellerBuyerDetails({
        ...base,
        dropshipDestination: dropship,
        isIncoming: false,
        pickingTypeCode: 'dropship',
      }),
    ).toEqual({
      sellerDetails: company,
      dispatchDetails: partner,
      buyerDetails: partner,
      shipToDetails: dropship,
    });
    expect(sellerBuyerDetails({ ...base, isIncoming: false, pickingTypeCode: 'dropship' })).toEqual(
      {
        sellerDetails: company,
        dispatchDetails: warehouse,
        buyerDetails: partner,
        shipToDetails: partner,
      },
    );
  });
});

describe('ewaybillDisplayName', () => {
  test('challan and pending have fixed labels, others show the number', () => {
    expect(ewaybillDisplayName({ state: 'challan', name: null })).toBe('Challan');
    expect(ewaybillDisplayName({ state: 'pending', name: null })).toBe('Pending');
    expect(ewaybillDisplayName({ state: 'generated', name: '1234' })).toBe('1234');
    expect(ewaybillDisplayName({ state: 'cancel', name: '1234' })).toBe('1234');
  });
});

describe('computeEwaybillFiscalPosition', () => {
  const input = {
    hasPicking: true,
    state: 'pending',
    isIncoming: false,
    partnerBillFromId: 10,
    partnerBillToId: 20,
    fiscalPositionForPartner: (id: number | null) => (id === 20 ? 'FP-BILL-TO' : null),
    pickingFiscalPosition: 'FP-PICKING',
  };

  test('only a pending e-waybill with a picking is computed', () => {
    expect(computeEwaybillFiscalPosition({ ...input, hasPicking: false })).toEqual({
      changed: false,
    });
    expect(computeEwaybillFiscalPosition({ ...input, state: 'generated' })).toEqual({
      changed: false,
    });
  });

  test('an outgoing e-waybill uses the bill-to partner', () => {
    expect(computeEwaybillFiscalPosition(input)).toEqual({
      changed: true,
      fiscalPosition: 'FP-BILL-TO',
    });
  });

  test('an incoming e-waybill uses bill-from, falling back to bill-to when unset', () => {
    const fiscalPositionForPartner = (id: number | null) => (id === 10 ? 'FP-BILL-FROM' : null);
    expect(
      computeEwaybillFiscalPosition({
        ...input,
        isIncoming: true,
        fiscalPositionForPartner,
      }),
    ).toEqual({ changed: true, fiscalPosition: 'FP-BILL-FROM' });
    expect(
      computeEwaybillFiscalPosition({
        ...input,
        isIncoming: true,
        partnerBillFromId: null,
        fiscalPositionForPartner,
      }),
    ).toEqual({ changed: true, fiscalPosition: 'FP-PICKING' });
  });

  test('the picking fiscal position is the fallback, and null when both are unset', () => {
    expect(computeEwaybillFiscalPosition({ ...input, partnerBillToId: null })).toEqual({
      changed: true,
      fiscalPosition: 'FP-PICKING',
    });
    expect(
      computeEwaybillFiscalPosition({
        ...input,
        partnerBillToId: null,
        pickingFiscalPosition: null,
      }),
    ).toEqual({ changed: true, fiscalPosition: null });
  });

  test('the dependency list names both source documents', () => {
    expect(EWAYBILL_DEPENDENCIES).toEqual(['account_move_id', 'picking_id']);
  });
});

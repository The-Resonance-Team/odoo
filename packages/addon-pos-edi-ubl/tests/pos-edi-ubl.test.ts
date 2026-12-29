import { describe, expect, test } from 'bun:test';

import {
  POS_EDI_UBL_VERSION,
  POS_INVOICE_TYPE_CODE,
  POS_ORDER_FIXED_TAXES_AS_ALLOWANCE_CHARGES,
  POS_ORDER_USE_COMPANY_CURRENCY,
  buildPosOrderHeaderNodes,
  buildPosOrderMonetaryTotalPatch,
  exportPosOrderConstraints,
  getPosOrderDocumentType,
  getPosOrderLineItemNameDescription,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_edi_ubl/models/pos_edi_ubl_21.py

describe('POS order UBL config decisions (pos_edi_ubl_21.py:43-67)', () => {
  test('uses order currency and exports fixed taxes as allowance charges', () => {
    expect(POS_ORDER_USE_COMPANY_CURRENCY).toBe(false);
    expect(POS_ORDER_FIXED_TAXES_AS_ALLOWANCE_CHARGES).toBe(true);
  });

  test('document type is invoice for a non-negative total, credit note otherwise', () => {
    expect(getPosOrderDocumentType(100)).toBe('invoice');
    expect(getPosOrderDocumentType(0)).toBe('invoice');
    expect(getPosOrderDocumentType(-0.01)).toBe('credit_note');
  });
});

describe('POS order UBL header nodes (pos_edi_ubl_21.py:88-101)', () => {
  test('invoice header carries UBL 2.0, order identity and invoice type code 380', () => {
    expect(
      buildPosOrderHeaderNodes({
        name: 'Shop/0001',
        dateOrder: '2024-05-01',
        amountTotal: 42,
        generalCustomerNote: 'Thanks',
        currencyName: 'EUR',
      }),
    ).toEqual({
      'cbc:UBLVersionID': { _text: POS_EDI_UBL_VERSION },
      'cbc:ID': { _text: 'Shop/0001' },
      'cbc:IssueDate': { _text: '2024-05-01' },
      'cbc:Note': { _text: 'Thanks' },
      'cbc:DocumentCurrencyCode': { _text: 'EUR' },
      'cac:OrderReference': { 'cbc:ID': { _text: 'Shop/0001' } },
      'cbc:InvoiceTypeCode': { _text: POS_INVOICE_TYPE_CODE },
    });
  });

  test('credit note header omits the invoice type code (key set to null)', () => {
    const node = buildPosOrderHeaderNodes({
      name: 'Shop/0002',
      dateOrder: '2024-05-02',
      amountTotal: -10,
      generalCustomerNote: null,
      currencyName: 'USD',
    });

    expect(node['cbc:InvoiceTypeCode']).toBeNull();
    expect(node['cbc:Note']).toEqual({ _text: null });
    expect(node['cbc:UBLVersionID']).toEqual({ _text: '2.0' });
  });
});

describe('POS order UBL monetary total patch (pos_edi_ubl_21.py:119-136)', () => {
  test('prepaid is tax-exclusive amount minus amount paid, payable is amount paid', () => {
    expect(
      buildPosOrderMonetaryTotalPatch({
        taxExclusiveAmount: 100,
        amountPaid: 40,
        currencyDecimalPlaces: 2,
        currencyName: 'EUR',
      }),
    ).toEqual({
      'cbc:PrepaidAmount': { _text: '60.00', currencyID: 'EUR' },
      'cbc:PayableAmount': { _text: '40.00', currencyID: 'EUR' },
    });
  });

  test('fully paid order leaves no prepaid remainder', () => {
    expect(
      buildPosOrderMonetaryTotalPatch({
        taxExclusiveAmount: 15.5,
        amountPaid: 15.5,
        currencyDecimalPlaces: 2,
        currencyName: 'USD',
      }),
    ).toEqual({
      'cbc:PrepaidAmount': { _text: '0.00', currencyID: 'USD' },
      'cbc:PayableAmount': { _text: '15.50', currencyID: 'USD' },
    });
  });
});

describe('POS order UBL line item name/description (pos_edi_ubl_21.py:186-194)', () => {
  test('normalizes newlines and fills missing item name from the line name', () => {
    expect(getPosOrderLineItemNameDescription('Coffee\nLarge', null)).toEqual({
      description: 'Coffee Large',
      name: 'Coffee Large',
    });
  });

  test('keeps an existing item name but still sets description', () => {
    expect(getPosOrderLineItemNameDescription('Tea', 'Product A')).toEqual({
      description: 'Tea',
      name: 'Product A',
    });
  });

  test('empty or missing line name leaves the item untouched', () => {
    expect(getPosOrderLineItemNameDescription('', 'Product A')).toBeNull();
    expect(getPosOrderLineItemNameDescription(null, 'Product A')).toBeNull();
    expect(getPosOrderLineItemNameDescription(undefined, null)).toBeNull();
  });
});

describe('POS order UBL export constraints (pos_edi_ubl_21.py:200-201)', () => {
  test('declares no extra constraints', () => {
    expect(exportPosOrderConstraints()).toEqual({});
  });
});

import { describe, expect, test } from 'bun:test';

import {
  PURCHASE_BIS3_CUSTOMIZATION_ID,
  PURCHASE_BIS3_DOCUMENT_TYPE,
  PURCHASE_BIS3_FIXED_TAXES_AS_ALLOWANCE_CHARGES,
  PURCHASE_BIS3_IMPORT_FILE_TYPE,
  PURCHASE_BIS3_IMPORT_PRIORITY,
  PURCHASE_BIS3_ORDER_TYPE_CODE,
  PURCHASE_BIS3_PROFILE_ID,
  PURCHASE_BIS3_USE_COMPANY_CURRENCY,
  PURCHASE_ORDER_IMPORT_ACTIVITY_PREFIX,
  formatPurchaseOrderImportActivity,
  getPurchaseOrderBuyerItemId,
  getPurchaseOrderDeliveryNodeClearings,
  getPurchaseOrderDeliveryPartnerId,
  getPurchaseOrderDiscountNodeClearings,
  getPurchaseOrderHeaderValues,
  getPurchaseOrderImportDecoder,
  getPurchaseOrderImportFileType,
  getPurchaseOrderLineItemName,
  getPurchaseOrderLineValsList,
  getPurchaseOrderSellerItemId,
  isPurchaseBis3CustomizationId,
  normalizePurchaseOrderImportLine,
  shouldBlockInvoiceLineGroupUngroup,
} from '../index';

// Odoo 20 source: odoo-old/addons/purchase_edi_ubl_bis3/models/ and tests/.

describe('BIS3 purchase order constants (purchase_edi_xml_ubl_bis3.py)', () => {
  test('export identifiers match the Odoo builder', () => {
    expect(PURCHASE_BIS3_CUSTOMIZATION_ID).toBe('urn:fdc:peppol.eu:poacc:trns:order:3');
    expect(PURCHASE_BIS3_PROFILE_ID).toBe('urn:fdc:peppol.eu:poacc:bis:ordering:3');
    expect(PURCHASE_BIS3_ORDER_TYPE_CODE).toBe('105');
    expect(PURCHASE_BIS3_DOCUMENT_TYPE).toBe('order');
    expect(PURCHASE_BIS3_USE_COMPANY_CURRENCY).toBe(false);
    expect(PURCHASE_BIS3_FIXED_TAXES_AS_ALLOWANCE_CHARGES).toBe(true);
  });
});

describe('import file type and decoder (purchase_order.py)', () => {
  test('only the BIS Ordering 3 customization id selects this handler', () => {
    expect(isPurchaseBis3CustomizationId(PURCHASE_BIS3_CUSTOMIZATION_ID)).toBe(true);
    expect(isPurchaseBis3CustomizationId('urn:other')).toBe(false);
    expect(isPurchaseBis3CustomizationId(null)).toBe(false);
    expect(getPurchaseOrderImportFileType(PURCHASE_BIS3_CUSTOMIZATION_ID)).toBe(
      PURCHASE_BIS3_IMPORT_FILE_TYPE,
    );
    expect(getPurchaseOrderImportFileType('urn:other')).toBeNull();
  });

  test('decoder is returned only for the BIS3 purchase file type', () => {
    expect(getPurchaseOrderImportDecoder(PURCHASE_BIS3_IMPORT_FILE_TYPE)).toEqual({
      priority: PURCHASE_BIS3_IMPORT_PRIORITY,
      decoder: PURCHASE_BIS3_IMPORT_FILE_TYPE,
    });
    expect(getPurchaseOrderImportDecoder('something.else')).toBeNull();
  });
});

describe('import activity and line mapping (purchase_order.py)', () => {
  test('activity body keeps the Odoo warning prefix', () => {
    expect(PURCHASE_ORDER_IMPORT_ACTIVITY_PREFIX).toBe('Some information could not be imported:');
    expect(formatPurchaseOrderImportActivity('\n- x')).toBe(
      'Some information could not be imported:\n- x',
    );
  });

  test('allowance/charge tuples become sequence-0 purchase lines', () => {
    expect(
      getPurchaseOrderLineValsList([
        ['Discount', 1, -5, [3]],
        ['Fee', 2, 10, []],
      ]),
    ).toEqual([
      { sequence: 0, name: 'Discount', productQty: 1, priceUnit: -5, taxIds: [3] },
      { sequence: 0, name: 'Fee', productQty: 2, priceUnit: 10, taxIds: [] },
    ]);
  });
});

describe('invoice line group/ungroup guard (account_move.py)', () => {
  test('blocks when any line is linked to a purchase order', () => {
    expect(shouldBlockInvoiceLineGroupUngroup([{ purchaseOrderId: 7 }, {}])).toBe(true);
    expect(shouldBlockInvoiceLineGroupUngroup([{ purchaseOrderId: false }])).toBe(false);
    expect(shouldBlockInvoiceLineGroupUngroup([{}, { purchaseOrderId: null }])).toBe(false);
    expect(shouldBlockInvoiceLineGroupUngroup([])).toBe(false);
  });
});

describe('order line item identifiers and names (purchase_edi_xml_ubl_bis3.py)', () => {
  test('buyer item id prefers default_code then product id', () => {
    expect(getPurchaseOrderBuyerItemId({ id: 42, defaultCode: 'AAA' })).toBe('AAA');
    expect(getPurchaseOrderBuyerItemId({ id: 42, defaultCode: '' })).toBe(42);
    expect(getPurchaseOrderBuyerItemId({ id: 42, defaultCode: null })).toBe(42);
  });

  test('seller item id uses supplier product code or null', () => {
    expect(getPurchaseOrderSellerItemId({ productCode: 'V-001' })).toBe('V-001');
    expect(getPurchaseOrderSellerItemId({ productCode: '' })).toBeNull();
    expect(getPurchaseOrderSellerItemId(null)).toBeNull();
  });

  test('supplier product name overrides the base line name', () => {
    expect(getPurchaseOrderLineItemName('Base', { productName: 'Supplier name' })).toBe(
      'Supplier name',
    );
    expect(getPurchaseOrderLineItemName('Base', { productName: '' })).toBe('Base');
    expect(getPurchaseOrderLineItemName('Base', null)).toBe('Base');
  });
});

describe('delivery partner selection (purchase_edi_xml_ubl_bis3.py)', () => {
  test('dest address wins, else first delivery child, else customer', () => {
    const children = [
      { id: 10, type: 'invoice' },
      { id: 11, type: 'delivery' },
      { id: 12, type: 'delivery' },
    ];
    expect(
      getPurchaseOrderDeliveryPartnerId({
        destAddressId: 99,
        customerId: 1,
        customerChildren: children,
      }),
    ).toBe(99);
    expect(getPurchaseOrderDeliveryPartnerId({ customerId: 1, customerChildren: children })).toBe(
      11,
    );
    expect(getPurchaseOrderDeliveryPartnerId({ customerId: 1, customerChildren: [] })).toBe(1);
  });
});

describe('import line normalization (purchase_edi_xml_ubl_bis3.py)', () => {
  test('maps quantity to product_qty and drops deferred dates', () => {
    expect(
      normalizePurchaseOrderImportLine({
        quantity: 3,
        deferredStartDate: '2025-01-01',
        deferredEndDate: '2025-02-01',
        name: 'x',
      }),
    ).toEqual({ productQty: 3, name: 'x' });
    expect(normalizePurchaseOrderImportLine({ name: 'x' })).toEqual({ name: 'x' });
  });
});

describe('export header and node clearings (purchase_edi_xml_ubl_bis3.py)', () => {
  test('header values match the Odoo BIS3 order export', () => {
    // Mirrors tests/test_purchase_order_edi_gen.py expected XML values.
    expect(
      getPurchaseOrderHeaderValues({
        orderName: 'My PO',
        issueDate: '2025-04-18',
        currencyCode: 'USD',
        partnerRef: 'SO/1234',
      }),
    ).toEqual({
      customizationId: 'urn:fdc:peppol.eu:poacc:trns:order:3',
      profileId: 'urn:fdc:peppol.eu:poacc:bis:ordering:3',
      id: 'My PO',
      issueDate: '2025-04-18',
      orderTypeCode: '105',
      note: null,
      documentCurrencyCode: 'USD',
      quotationDocumentReferenceId: 'SO/1234',
    });
  });

  test('note and partner ref are null when absent', () => {
    const vals = getPurchaseOrderHeaderValues({
      orderName: 'PO1',
      issueDate: '2025-01-01',
      currencyCode: 'EUR',
      note: '',
      partnerRef: '',
    });
    expect(vals.note).toBeNull();
    expect(vals.quotationDocumentReferenceId).toBeNull();
  });

  test('discount and delivery overlays clear the optional nodes', () => {
    expect(getPurchaseOrderDiscountNodeClearings()).toEqual({
      allowanceChargeReason: null,
      multiplierFactorNumeric: null,
      baseAmount: null,
    });
    expect(getPurchaseOrderDeliveryNodeClearings()).toEqual({
      actualDeliveryDate: null,
      deliveryLocation: null,
    });
  });
});

// Odoo 20 source: odoo-old/addons/sale_edi_ubl/models/sale_order.py
// (_get_edi_builders :9-10, _get_import_file_type :12-20,
// _get_edi_decoder :22-32, _create_activity_set_details :34-46,
// _get_line_vals_list :48-61, _action_confirm :63-75).
import { describe, expect, test } from 'bun:test';

import {
  ACTIVITY_TODO_XML_ID,
  SALE_EDI_BUILDER,
  SALE_EDI_DECODER_PRIORITY,
  SALE_ORDER_CUSTOMIZATION_ID,
  buildActivitySetDetailsMessage,
  classifySaleImportFileType,
  getActivitySetDetailsPlan,
  getSaleEdiBuilders,
  getSaleEdiDecoder,
  getSaleLineValsList,
  shouldStoreCustomerProductReference,
} from '../index';

describe('getSaleEdiBuilders (_get_edi_builders)', () => {
  test('the sale UBL BIS3 builder is appended to the base builders', () => {
    expect(getSaleEdiBuilders(['sale.edi.xml.ubl_20'])).toEqual([
      'sale.edi.xml.ubl_20',
      'sale.edi.xml.ubl_bis3',
    ]);
    expect(SALE_EDI_BUILDER).toBe('sale.edi.xml.ubl_bis3');
  });
});

describe('classifySaleImportFileType (_get_import_file_type)', () => {
  test('the Peppol order customization id is the sale UBL BIS3 type', () => {
    expect(classifySaleImportFileType(SALE_ORDER_CUSTOMIZATION_ID)).toBe('sale.edi.xml.ubl_bis3');
  });

  test('any other customization id falls back on the base detection', () => {
    expect(classifySaleImportFileType('urn:cen.eu:en16931:2017')).toBeNull();
    expect(classifySaleImportFileType(null)).toBeNull();
    expect(classifySaleImportFileType(undefined)).toBeNull();
  });
});

describe('getSaleEdiDecoder (_get_edi_decoder)', () => {
  test('the sale UBL BIS3 type decodes the order import at priority 20', () => {
    expect(getSaleEdiDecoder('sale.edi.xml.ubl_bis3')).toEqual({
      priority: 20,
      decoder: 'sale.edi.xml.ubl_bis3._import_order_ubl',
    });
    expect(SALE_EDI_DECODER_PRIORITY).toBe(20);
  });

  test('another type keeps the fallback decoder', () => {
    const fallback = { priority: 10, decoder: 'account.edi.xml.ubl_bis3._import_invoice_ubl_cii' };
    expect(getSaleEdiDecoder('account.edi.xml.ubl_bis3', fallback)).toBe(fallback);
    expect(getSaleEdiDecoder(null)).toBeNull();
  });
});

describe('_create_activity_set_details', () => {
  test('the message is the warning header plus the import body', () => {
    expect(buildActivitySetDetailsMessage('\nLine 1: no product')).toBe(
      'Some information could not be imported:\nLine 1: no product',
    );
  });

  test('the plan targets the to-do activity of the user', () => {
    expect(getActivitySetDetailsPlan('\nLine 1: no product', 9)).toEqual({
      activityTypeXmlId: 'mail.mail_activity_data_todo',
      userId: 9,
      note: 'Some information could not be imported:\nLine 1: no product',
    });
    expect(ACTIVITY_TODO_XML_ID).toBe('mail.mail_activity_data_todo');
  });
});

describe('getSaleLineValsList (_get_line_vals_list)', () => {
  test('each tuple becomes a sequence-0 line with a set tax command', () => {
    expect(
      getSaleLineValsList([
        ['Product A', 10, 50, [1, 2]],
        ['Product B', 1, 10, []],
      ]),
    ).toEqual([
      {
        sequence: 0,
        name: 'Product A',
        product_uom_qty: 10,
        price_unit: 50,
        tax_ids: [[6, 0, [1, 2]]],
      },
      {
        sequence: 0,
        name: 'Product B',
        product_uom_qty: 1,
        price_unit: 10,
        tax_ids: [[6, 0, []]],
      },
    ]);
  });
});

describe('shouldStoreCustomerProductReference (_action_confirm)', () => {
  test('both the reference and the product are required', () => {
    expect(
      shouldStoreCustomerProductReference({ ediCustomerProductRef: 'REF-A', productId: 7 }),
    ).toBe(true);
    expect(
      shouldStoreCustomerProductReference({ ediCustomerProductRef: 'REF-A', productId: null }),
    ).toBe(false);
    expect(shouldStoreCustomerProductReference({ productId: 7 })).toBe(false);
    expect(shouldStoreCustomerProductReference({ ediCustomerProductRef: '', productId: 7 })).toBe(
      false,
    );
  });
});

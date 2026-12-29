// Odoo 20 source: odoo-old/addons/sale_edi_ubl/models/
// customer_product_reference.py:10-26 and sale_order_line.py:9.
import { describe, expect, test } from 'bun:test';

import {
  CUSTOMER_PRODUCT_REFERENCE_FIELDS,
  CUSTOMER_PRODUCT_REFERENCE_UNIQUE_CONSTRAINT,
  CUSTOMER_PRODUCT_REFERENCE_UNIQUE_ERROR,
  SALE_ORDER_LINE_EDI_FIELDS,
} from '../index';

describe('sale_edi_ubl field specifications', () => {
  test('customer.product.reference declares its three fields', () => {
    expect(CUSTOMER_PRODUCT_REFERENCE_FIELDS).toEqual([
      {
        name: 'product_id',
        type: 'many2one',
        relation: 'product.product',
        required: true,
        index: true,
        ondelete: 'cascade',
      },
      {
        name: 'partner_id',
        type: 'many2one',
        relation: 'res.partner',
        required: true,
        ondelete: 'cascade',
      },
      { name: 'customer_product_reference', type: 'char', required: true },
    ]);
  });

  test('_product_partner_unique is the (product, partner) uniqueness', () => {
    expect(CUSTOMER_PRODUCT_REFERENCE_UNIQUE_CONSTRAINT).toEqual({
      attribute: '_product_partner_unique',
      definition: 'unique (product_id, partner_id)',
      message: 'The customer reference with the same product and partner already exists!',
    });
    expect(CUSTOMER_PRODUCT_REFERENCE_UNIQUE_ERROR).toBe(
      'The customer reference with the same product and partner already exists!',
    );
  });

  test('sale.order.line gets the customer product reference char', () => {
    expect(SALE_ORDER_LINE_EDI_FIELDS).toEqual([
      { name: 'edi_customer_product_ref', type: 'char' },
    ]);
  });
});

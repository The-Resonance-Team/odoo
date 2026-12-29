import { describe, expect, test } from 'bun:test';

import { computeInvoicingMessage } from '../index';

// Odoo 20 source: odoo-old/addons/stock_delivery/wizard/choose_delivery_carrier.py
// (pinned 67611077d3ee), _compute_invoicing_message :9-13.

describe('computeInvoicingMessage (_compute_invoicing_message, :9-13)', () => {
  const input = {
    baseMessage: 'The shipping price is estimated.',
    realCostMessage: 'The shipping price will be set once the delivery is done.',
  };

  test('a real-cost carrier replaces the message', () => {
    // :12-13 invoice_policy == 'real'
    expect(computeInvoicingMessage({ ...input, invoicePolicy: 'real' })).toBe(
      'The shipping price will be set once the delivery is done.',
    );
  });

  test('another policy keeps the super message', () => {
    expect(computeInvoicingMessage({ ...input, invoicePolicy: 'order' })).toBe(
      'The shipping price is estimated.',
    );
  });
});

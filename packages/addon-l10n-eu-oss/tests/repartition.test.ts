import { describe, expect, test } from 'bun:test';

import { ossRepartitionLines } from '../index';

// Odoo source: odoo-old/addons/l10n_eu_oss/models/res_company.py:149-158.
const TAGS = {
  invoice_base_tag: ['invoice-base', 'oss'],
  invoice_tax_tag: ['oss'],
  refund_base_tag: ['refund-base', 'oss'],
  refund_tax_tag: ['oss'],
};

describe('ossRepartitionLines', () => {
  test('creates invoice base, invoice tax, refund base and refund tax with the tags', () => {
    expect(ossRepartitionLines(TAGS)).toEqual({
      invoice: [
        { documentType: 'invoice', repartitionType: 'base', tagIds: ['invoice-base', 'oss'] },
        { documentType: 'invoice', repartitionType: 'tax', tagIds: ['oss'] },
      ],
      refund: [
        { documentType: 'refund', repartitionType: 'base', tagIds: ['refund-base', 'oss'] },
        { documentType: 'refund', repartitionType: 'tax', tagIds: ['oss'] },
      ],
    });
  });

  test('links the OSS account on all four lines when it exists', () => {
    const lines = ossRepartitionLines(TAGS, 9);
    expect(lines.invoice[0].accountId).toBe(9);
    expect(lines.invoice[1].accountId).toBe(9);
    expect(lines.refund[0].accountId).toBe(9);
    expect(lines.refund[1].accountId).toBe(9);
  });

  test('omits the account when it is null or undefined', () => {
    expect('accountId' in ossRepartitionLines(TAGS, null).invoice[0]).toBe(false);
    expect('accountId' in ossRepartitionLines(TAGS, undefined).invoice[0]).toBe(false);
  });
});

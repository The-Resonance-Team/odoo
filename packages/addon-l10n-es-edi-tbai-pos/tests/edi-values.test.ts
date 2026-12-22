import { describe, expect, it } from 'bun:test';

import {
  attachmentValues,
  baseLineNames,
  creditNoteValues,
  signBaseLineAmounts,
  tbaiPosValues,
} from '../index';

describe('baseLineNames', () => {
  it('uses the source record name', () => {
    expect(
      baseLineNames([
        { recordName: 'Desk', priceUnit: 100 },
        { recordName: 'Chair', priceUnit: 20, name: 'old' },
      ]),
    ).toEqual([
      { recordName: 'Desk', priceUnit: 100, name: 'Desk' },
      { recordName: 'Chair', priceUnit: 20, name: 'Chair' },
    ]);
  });

  it('does not mutate the input lines', () => {
    const lines = [{ recordName: 'Desk' }];
    baseLineNames(lines);
    expect(lines).toEqual([{ recordName: 'Desk' }]);
  });
});

describe('signBaseLineAmounts', () => {
  it('keeps a sale line unchanged', () => {
    expect(
      signBaseLineAmounts({ sign: 1, grossPriceUnit: 100, discountAmount: 0, priceTotal: 121 }),
    ).toEqual({ sign: 1, grossPriceUnit: 100, discountAmount: 0, priceTotal: 121 });
  });

  it('negates the unit price, discount and total of a refund line', () => {
    // test_tbai_xml_order_and_refund_amounts_with_discount_and_giftcard: the
    // refund XML carries the negated order amounts, the subtotal is untouched.
    expect(
      signBaseLineAmounts({
        sign: -1,
        grossPriceUnit: 100,
        discountAmount: 10,
        priceTotal: 121,
        priceSubtotal: 100,
      }),
    ).toEqual({
      sign: -1,
      grossPriceUnit: -100,
      discountAmount: -10,
      priceTotal: -121,
      priceSubtotal: 100,
    });
  });

  it('does not mutate the input line', () => {
    const line = { sign: -1, grossPriceUnit: 100, discountAmount: 0, priceTotal: 121 };
    signBaseLineAmounts(line);
    expect(line).toEqual({ sign: -1, grossPriceUnit: 100, discountAmount: 0, priceTotal: 121 });
  });
});

describe('tbaiPosValues', () => {
  const partner = { id: 3, vat: 'ESF35999705' };
  const taxes = [{ id: 1 }, { id: 2 }];
  const attachment = attachmentValues({ name: 'Order 00001-001-0001', orderId: 42 });

  it('assembles a simplified sale with no delivery date and manual origin', () => {
    const creditNote = creditNoteValues(null);
    const values = tbaiPosValues({
      partner,
      currencyRate: 0.87,
      taxes,
      regimeCode: '01',
      baseLines: [
        { sign: 1, grossPriceUnit: 100, discountAmount: 0, priceTotal: 121, name: 'Desk' },
      ],
      attachment,
      creditNote,
    });
    expect(values).toEqual({
      is_sale: true,
      partner,
      is_simplified: true,
      delivery_date: null,
      attachment_name: 'Order 00001-001-0001_post.xml',
      res_model: 'pos.order',
      res_id: 42,
      is_refund: false,
      refund_reason: 'R5',
      refunded_doc: false,
      refunded_doc_invoice_date: false,
      refunded_name: false,
      origin: 'manual',
      taxes,
      regime_code: '01',
      rate: 0.87,
      base_lines: [
        { sign: 1, grossPriceUnit: 100, discountAmount: 0, priceTotal: 121, name: 'Desk' },
      ],
    });
  });

  it('signs every base line of a refund order', () => {
    const postDocument = { id: 5 };
    const values = tbaiPosValues({
      partner,
      currencyRate: 1,
      taxes,
      regimeCode: '01',
      baseLines: [
        { sign: -1, grossPriceUnit: 100, discountAmount: 0, priceTotal: 121 },
        { sign: -1, grossPriceUnit: -10, discountAmount: 0, priceTotal: -12.1 },
        { sign: -1, grossPriceUnit: -20, discountAmount: 0, priceTotal: -24.2 },
      ],
      attachment,
      creditNote: creditNoteValues({
        postDocument,
        dateOrder: '2026-01-02',
        posReference: 'Order 00001-001-0001',
      }),
    });
    expect(values.base_lines.map((line) => [line.grossPriceUnit, line.priceTotal])).toEqual([
      [-100, -121],
      [10, 12.1],
      [20, 24.2],
    ]);
    expect(values.is_refund).toBe(true);
    expect(values.refund_reason).toBe('R5');
    expect(values.refunded_doc).toBe(postDocument);
    expect(values.refunded_doc_invoice_date).toBe('2026-01-02');
    expect(values.refunded_name).toBe('Order 00001-001-0001');
  });

  it('does not mutate the base lines', () => {
    const line = { sign: -1, grossPriceUnit: 100, discountAmount: 0, priceTotal: 121 };
    tbaiPosValues({
      partner,
      currencyRate: 1,
      taxes,
      regimeCode: '01',
      baseLines: [line],
      attachment,
      creditNote: creditNoteValues(null),
    });
    expect(line).toEqual({ sign: -1, grossPriceUnit: 100, discountAmount: 0, priceTotal: 121 });
  });
});

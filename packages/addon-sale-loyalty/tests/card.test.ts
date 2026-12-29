// Odoo 20 source: sale_loyalty/models/loyalty_card.py, loyalty_history.py,
// loyalty_program.py, loyalty_reward.py and account_move_line.py;
// sale_loyalty/tests/test_loyalty.py:275-304 (archiving a card unlinks draft
// points), :1395-1432 (draft points after archiving).
import { describe, expect, test } from 'bun:test';

import {
  computeDiscountProductValues,
  computeOrderCount,
  computeOrderPortalUrl,
  computeSignature,
  computeTotalOrderCount,
  computeUseCount,
  getMailPartnerFields,
  hasSourceOrder,
  planRewardUnlink,
  selectDefaultTemplate,
  selectDiscountLineIds,
  selectDraftCouponPointEntryIds,
  selectMailAuthor,
} from '../index';

describe('loyalty.card extensions', () => {
  test('the default template falls back when the super one is empty', () => {
    // _get_default_template (loyalty_card.py:20-26).
    expect(selectDefaultTemplate({ superTemplateId: 3n, fallbackTemplateId: 4n })).toBe(3n);
    expect(selectDefaultTemplate({ superTemplateId: null, fallbackTemplateId: 4n })).toBe(4n);
    expect(selectDefaultTemplate({ superTemplateId: null, fallbackTemplateId: null })).toBeNull();
  });

  test('the order customer joins the mail partner fields', () => {
    // _mail_get_partner_fields (loyalty_card.py:28-31).
    expect(getMailPartnerFields(['partner_id'])).toEqual(['partner_id', 'order_id_partner_id']);
  });

  test('the salesperson authors the mail, else the order company, else the super author', () => {
    // _get_mail_author (loyalty_card.py:33-38).
    const base = {
      orderId: 1n,
      orderCompanyId: 2n,
      envCompanyIds: [2n],
      salespersonPartnerId: 8n,
      orderCompanyPartnerId: 9n,
      fallbackAuthorId: 7n,
    };
    expect(selectMailAuthor(base)).toBe(8n);
    expect(selectMailAuthor({ ...base, salespersonPartnerId: null })).toBe(9n);
    expect(selectMailAuthor({ ...base, envCompanyIds: [3n] })).toBe(7n);
    expect(selectMailAuthor({ ...base, orderId: null })).toBe(7n);
  });

  test('the salesperson signature wins when set', () => {
    // _get_signature (loyalty_card.py:40-41).
    expect(computeSignature({ salespersonSignature: 'Ann', fallbackSignature: 'Odoo' })).toBe(
      'Ann',
    );
    expect(computeSignature({ salespersonSignature: null, fallbackSignature: 'Odoo' })).toBe(
      'Odoo',
    );
  });

  test('the use count adds the sale line counts', () => {
    // _compute_use_count (loyalty_card.py:43-50).
    expect(computeUseCount({ baseCount: 1, saleLineCounts: [2, 3] })).toBe(6);
  });

  test('an order-generated card has a source order', () => {
    // _has_source_order (loyalty_card.py:52-53).
    expect(hasSourceOrder({ baseResult: false, orderId: 1n })).toBe(true);
    expect(hasSourceOrder({ baseResult: false, orderId: null })).toBe(false);
  });

  test('archiving unlinks the draft order point entries of the cards', () => {
    // action_archive (loyalty_card.py:55-59).
    expect(
      selectDraftCouponPointEntryIds({
        couponIds: [1n, 2n],
        entries: [
          { id: 10n, couponId: 1n, orderState: 'draft' },
          { id: 11n, couponId: 1n, orderState: 'sale' },
          { id: 12n, couponId: 3n, orderState: 'draft' },
        ],
      }),
    ).toEqual([10n]);
  });
});

describe('loyalty.history and loyalty.program extensions', () => {
  test('the order portal URL only for a sale order history', () => {
    // _get_order_portal_url (loyalty_history.py:9-12).
    const base = {
      orderId: 1n,
      orderModel: 'sale.order',
      portalUrl: '/my/orders/1',
      fallbackUrl: '',
    };
    expect(computeOrderPortalUrl(base)).toBe('/my/orders/1');
    expect(computeOrderPortalUrl({ ...base, orderModel: 'pos.order' })).toBe('');
    expect(computeOrderPortalUrl({ ...base, orderId: null })).toBe('');
  });

  test('an order counts once per program even when shared', () => {
    // _compute_order_count (loyalty_program.py:12-22).
    expect(
      computeOrderCount({
        groupRewardIds: [[1n, 2n], [3n], [2n]],
        programRewardIds: [2n],
      }),
    ).toBe(2);
  });

  test('the total order count adds the sale count', () => {
    // _compute_total_order_count (loyalty_program.py:24-27).
    expect(computeTotalOrderCount({ baseTotal: 5, orderCount: 2 })).toBe(7);
  });
});

describe('loyalty.reward and account.move.line extensions', () => {
  test('the discount product is invoiced on order', () => {
    // _get_discount_product_values (loyalty_reward.py:9-13).
    expect(computeDiscountProductValues([{ name: 'Discount', lstPrice: 0 }])).toEqual([
      { name: 'Discount', lstPrice: 0, invoicePolicy: 'order' },
    ]);
  });

  test('a reward used on a sale line is archived, else unlinked', () => {
    // unlink (loyalty_reward.py:15-19); test_unlink_reward.py:40-61.
    expect(planRewardUnlink({ rewardCount: 1, saleLineCount: 1 })).toBe('archive');
    expect(planRewardUnlink({ rewardCount: 2, saleLineCount: 1 })).toBe('unlink');
    expect(planRewardUnlink({ rewardCount: 1, saleLineCount: 0 })).toBe('unlink');
  });

  test('the discount move lines are the super ones plus lines with a discount sale line', () => {
    // _get_discount_lines (account_move_line.py:9-13).
    expect(
      selectDiscountLineIds({
        baseLineIds: [1n],
        discountSaleLineByMoveLine: new Map([
          [2n, [false, true]],
          [3n, [false]],
        ]),
      }),
    ).toEqual([1n, 2n]);
  });
});

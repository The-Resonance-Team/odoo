// Pure port of loyalty.program._program_type_default_values of Odoo 20.
// Source: odoo-old/addons/loyalty/models/loyalty_program.py (pinned
// 67611077d3ee):307-514. Recordsets and xmlids are replaced by the ids the
// caller resolves; translated labels are the English source terms.

import type { ProgramDefaultRefs, ProgramTypeDefaultsMap } from './program-types';

function productIds(id: bigint | null): bigint[] {
  return id === null ? [] : [id];
}

/**
 * _program_type_default_values (loyalty_program.py:307-514): the values each
 * program type writes on its rules, rewards and communication plans. The
 * ewallet rule keeps Odoo's string `"1"` for reward_point_amount as the ORM
 * converts it to the float 1; the port stores the converted number.
 */
export function programTypeDefaultValues(refs: ProgramDefaultRefs): ProgramTypeDefaultsMap {
  const loyaltyCardPlan = {
    clear: true,
    create: [{ trigger: 'create', mail_template_id: refs.loyaltyCardMailTemplateId }],
  } as const;
  return {
    coupons: {
      applies_on: 'current',
      trigger: 'with_code',
      portal_visible: false,
      portal_point_name: 'Coupon point(s)',
      rule_ids: { clear: true },
      reward_ids: { clear: true, create: [{ required_points: 1, discount: 10 }] },
      communication_plan_ids: loyaltyCardPlan,
    },
    promotion: {
      applies_on: 'current',
      trigger: 'auto',
      portal_visible: false,
      portal_point_name: 'Promo point(s)',
      rule_ids: {
        clear: true,
        create: [
          {
            reward_point_amount: 1,
            reward_point_mode: 'order',
            minimum_amount: 50,
            minimum_qty: 0,
          },
        ],
      },
      reward_ids: { clear: true, create: [{ required_points: 1, discount: 10 }] },
      communication_plan_ids: { clear: true },
    },
    gift_card: {
      applies_on: 'future',
      trigger: 'auto',
      portal_visible: true,
      portal_point_name: refs.currencySymbol,
      rule_ids: {
        clear: true,
        create: [
          {
            reward_point_amount: 1,
            reward_point_mode: 'money',
            reward_point_split: true,
            product_ids: productIds(refs.giftCardProductId),
            minimum_qty: 0,
          },
        ],
      },
      reward_ids: {
        clear: true,
        create: [
          {
            reward_type: 'discount',
            discount_mode: 'per_point',
            discount: 1,
            discount_applicability: 'order',
            required_points: 1,
            description: 'Gift Card',
          },
        ],
      },
      communication_plan_ids: {
        clear: true,
        create: [{ trigger: 'create', mail_template_id: refs.giftCardMailTemplateId }],
      },
    },
    loyalty: {
      applies_on: 'future',
      trigger: 'auto',
      portal_visible: true,
      portal_point_name: 'Loyalty point(s)',
      rule_ids: { clear: true, create: [{ reward_point_mode: 'money' }] },
      reward_ids: { clear: true, create: [{ discount: 5, required_points: 200 }] },
      communication_plan_ids: { clear: true },
    },
    ewallet: {
      trigger: 'auto',
      applies_on: 'future',
      portal_visible: true,
      portal_point_name: refs.currencySymbol,
      rule_ids: {
        clear: true,
        create: [
          {
            reward_point_amount: 1,
            reward_point_mode: 'money',
            reward_point_split: false,
            product_ids: productIds(refs.ewalletProductId),
          },
        ],
      },
      reward_ids: {
        clear: true,
        create: [
          {
            reward_type: 'discount',
            discount_mode: 'per_point',
            discount: 1,
            discount_applicability: 'order',
            required_points: 1,
            description: 'eWallet',
          },
        ],
      },
      communication_plan_ids: { clear: true },
    },
    promo_code: {
      applies_on: 'current',
      trigger: 'with_code',
      portal_visible: false,
      portal_point_name: 'Discount point(s)',
      rule_ids: {
        clear: true,
        create: [
          {
            mode: 'with_code',
            code: `PROMO_CODE_${refs.uuid.slice(0, 4)}`,
            minimum_qty: 0,
          },
        ],
      },
      reward_ids: {
        clear: true,
        create: [{ discount_applicability: 'order', discount_mode: 'percent', discount: 10 }],
      },
      communication_plan_ids: { clear: true },
    },
    buy_x_get_y: {
      applies_on: 'current',
      trigger: 'auto',
      portal_visible: false,
      portal_point_name: 'Credit(s)',
      rule_ids: {
        clear: true,
        create: [
          {
            reward_point_mode: 'unit',
            product_ids: productIds(refs.firstSaleProductId),
            minimum_qty: 2,
          },
        ],
      },
      reward_ids: {
        clear: true,
        create: [
          {
            reward_type: 'product',
            reward_product_id: refs.firstSaleProductId,
            required_points: 2,
          },
        ],
      },
      communication_plan_ids: { clear: true },
    },
    next_order_coupons: {
      applies_on: 'future',
      trigger: 'auto',
      portal_visible: true,
      portal_point_name: 'Coupon point(s)',
      rule_ids: { clear: true, create: [{ minimum_amount: 100, minimum_qty: 0 }] },
      reward_ids: {
        clear: true,
        create: [
          {
            reward_type: 'discount',
            discount_mode: 'percent',
            discount: 15,
            discount_applicability: 'order',
          },
        ],
      },
      communication_plan_ids: loyaltyCardPlan,
    },
  };
}

import { describe, expect, test } from 'bun:test';

import type { ProgramDefaultRefs } from '../index';
import {
  applyProgramTypeDefaults,
  applyTypeDefaultsForModel,
  getProgramTemplates,
  getTemplateValues,
  planProgramTypeWrites,
  programTypeDefaultValues,
  sanitizeProgramCreateValues,
} from '../index';

// Odoo 20 source: odoo-old/addons/loyalty/models/loyalty_program.py and
// odoo-old/addons/loyalty/tests/test_loyalty.py.

const refs: ProgramDefaultRefs = {
  firstSaleProductId: 100n,
  loyaltyCardMailTemplateId: 200n,
  giftCardMailTemplateId: 300n,
  giftCardProductId: 400n,
  ewalletProductId: 500n,
  currencySymbol: '$',
  uuid: 'abcd1234-0000-4000-8000-000000000000',
};

const defaults = programTypeDefaultValues(refs);

describe('_program_type_default_values (loyalty_program.py:307-514)', () => {
  test('promotion defaults match test_loyalty.py test_loyalty_program_default_values', () => {
    expect(defaults.promotion).toEqual({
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
    });
  });

  test('loyalty, gift card, eWallet and buy X get Y use their products', () => {
    expect(defaults.loyalty.rule_ids).toEqual({
      clear: true,
      create: [{ reward_point_mode: 'money' }],
    });
    expect(defaults.loyalty.reward_ids).toEqual({
      clear: true,
      create: [{ discount: 5, required_points: 200 }],
    });
    expect(defaults.gift_card.portal_point_name).toBe('$');
    expect(defaults.gift_card.rule_ids?.create?.[0].product_ids).toEqual([400n]);
    expect(defaults.gift_card.communication_plan_ids?.create?.[0].mail_template_id).toBe(300n);
    expect(defaults.ewallet.rule_ids?.create?.[0].product_ids).toEqual([500n]);
    expect(defaults.buy_x_get_y.rule_ids?.create?.[0]).toEqual({
      reward_point_mode: 'unit',
      product_ids: [100n],
      minimum_qty: 2,
    });
    expect(defaults.buy_x_get_y.reward_ids?.create?.[0].reward_product_id).toBe(100n);
  });

  test('the promo code placeholder takes the first four uuid characters', () => {
    expect(defaults.promo_code.rule_ids?.create?.[0].code).toBe('PROMO_CODE_abcd');
    expect(defaults.next_order_coupons.communication_plan_ids?.create?.[0].mail_template_id).toBe(
      200n,
    );
  });
});

describe('default_get merge (loyalty_program.py:20-29)', () => {
  test('only requested fields are overridden', () => {
    const base = { name: 'Test', rule_ids: 'old', applies_on: 'future' as const };
    expect(applyProgramTypeDefaults(base, 'promotion', ['rule_ids'], defaults)).toEqual({
      name: 'Test',
      rule_ids: defaults.promotion.rule_ids,
      applies_on: 'future',
    });
    expect(applyProgramTypeDefaults(base, 'promotion', [], defaults)).toBe(base);
    expect(applyProgramTypeDefaults(base, null, ['rule_ids'], defaults)).toBe(base);
  });

  test('reward and rule defaults merge the second create command', () => {
    expect(
      applyTypeDefaultsForModel(
        {},
        'promotion',
        ['required_points', 'discount'],
        defaults,
        'reward_ids',
      ),
    ).toEqual({ required_points: 1, discount: 10 });
    expect(
      applyTypeDefaultsForModel({}, 'promotion', ['required_points'], defaults, 'reward_ids'),
    ).toEqual({
      required_points: 1,
    });
    expect(
      applyTypeDefaultsForModel({}, 'loyalty', ['reward_point_mode'], defaults, 'rule_ids'),
    ).toEqual({ reward_point_mode: 'money' });
    expect(applyTypeDefaultsForModel({ a: 1 }, 'promotion', ['a'], defaults, 'rule_ids')).toEqual({
      a: 1,
    });
  });
});

describe('_compute_from_program_type (loyalty_program.py:515-524)', () => {
  test('programs are grouped by type in first-seen order', () => {
    const writes = planProgramTypeWrites(
      [
        { id: 1n, programType: 'promotion' },
        { id: 2n, programType: 'loyalty' },
        { id: 3n, programType: 'promotion' },
      ],
      defaults,
    );
    expect(writes.map((write) => [write.programType, write.programIds])).toEqual([
      ['promotion', [1n, 3n]],
      ['loyalty', [2n]],
    ]);
    expect(writes[0].values).toBe(defaults.promotion);
  });
});

describe('get_program_templates (loyalty_program.py:599-657)', () => {
  test('the gift/ewallet menu only shows gift and eWallet templates', () => {
    expect(Object.keys(getProgramTemplates('gift_ewallet'))).toEqual(['gift_card', 'ewallet']);
    expect(Object.keys(getProgramTemplates(null))).toEqual([
      'promotion',
      'promo_code',
      'buy_x_get_y',
      'next_order_coupons',
      'loyalty',
      'coupons',
      'fidelity',
    ]);
    expect(getProgramTemplates(null).fidelity).toEqual({
      title: 'Fidelity Card',
      description: 'Buy 10 products to get 10$ off on the 11th one',
      icon: 'fidelity_cards',
    });
  });
});

describe('_get_template_values (loyalty_program.py:684-748)', () => {
  test('templates carry their name, type and type defaults', () => {
    const values = getTemplateValues(refs);
    expect(values.promotion.name).toBe('Promotional Program');
    expect(values.promotion.program_type).toBe('promotion');
    expect(values.promotion.applies_on).toBe('current');
    expect(values.promotion.rule_ids).toEqual(defaults.promotion.rule_ids);
    expect(values.fidelity).toEqual({
      name: 'Fidelity Cards',
      program_type: 'loyalty',
      applies_on: 'both',
      trigger: 'auto',
      rule_ids: { create: [{ reward_point_mode: 'unit', product_ids: [100n] }] },
      reward_ids: {
        create: [
          {
            discount_mode: 'per_order',
            required_points: 11,
            discount_applicability: 'specific',
            discount_product_ids: [100n],
            discount: 10,
          },
        ],
      },
    });
  });
});

describe('create (loyalty_program.py:749-762)', () => {
  test('trigger_product_ids is dropped except for gift cards and eWallets', () => {
    expect(
      sanitizeProgramCreateValues({ program_type: 'promotion', trigger_product_ids: [1n] }),
    ).toEqual({ program_type: 'promotion' });
    expect(
      sanitizeProgramCreateValues({ program_type: 'gift_card', trigger_product_ids: [1n] }),
    ).toEqual({ program_type: 'gift_card', trigger_product_ids: [1n] });
    expect(sanitizeProgramCreateValues({ trigger_product_ids: [1n] })).toEqual({});
  });
});

// Odoo 20 source: odoo-old/addons/sale_loyalty_delivery/models/loyalty_program.py:10-38.
import { describe, expect, test } from 'bun:test';

import {
  addShippingLoyaltyDefaultValues,
  applyShippingProgramTemplateDescription,
  applyShippingTemplateValues,
  type ProgramTemplateValues,
  type ProgramTypeDefaults,
  clearCommand,
  createCommand,
} from '../index';

describe('addShippingLoyaltyDefaultValues (_program_type_default_values, loyalty_program.py:10-18)', () => {
  test('appends the 100-point shipping reward to the loyalty defaults', () => {
    const base: ProgramTypeDefaults = {
      loyalty: {
        applies_on: 'both',
        reward_ids: [clearCommand(), createCommand({ reward_type: 'discount', discount: 10 })],
      },
      coupons: { reward_ids: [clearCommand()] },
    };
    expect(addShippingLoyaltyDefaultValues(base).loyalty?.reward_ids).toEqual([
      clearCommand(),
      createCommand({ reward_type: 'discount', discount: 10 }),
      createCommand({ reward_type: 'shipping', required_points: 100 }),
    ]);
  });

  test('leaves the input untouched and ignores missing loyalty defaults', () => {
    const base: ProgramTypeDefaults = {
      loyalty: { reward_ids: [clearCommand()] },
    };
    const result = addShippingLoyaltyDefaultValues(base);
    expect(base.loyalty?.reward_ids).toEqual([clearCommand()]);
    expect(result).not.toBe(base);
    expect(addShippingLoyaltyDefaultValues({ coupons: {} })).toEqual({ coupons: {} });
  });
});

describe('applyShippingProgramTemplateDescription (get_program_templates, loyalty_program.py:20-28)', () => {
  test('overrides the promotion description and keeps other templates', () => {
    const result = applyShippingProgramTemplateDescription({
      promotion: { title: 'Promotional Program', description: 'Automatic promo: 10% off' },
      loyalty: { title: 'Loyalty Cards', description: 'Loyalty' },
    });
    expect(result.promotion?.description).toBe(
      'Automatic promotion: free shipping on orders higher than $50',
    );
    expect(result.promotion?.title).toBe('Promotional Program');
    expect(result.loyalty?.description).toBe('Loyalty');
  });

  test('does nothing without a promotion template', () => {
    expect(applyShippingProgramTemplateDescription({ gift_card: { title: 'Gift Card' } })).toEqual({
      gift_card: { title: 'Gift Card' },
    });
  });
});

describe('applyShippingTemplateValues (_get_template_values, loyalty_program.py:30-38)', () => {
  test('replaces promotion rewards with a clear and one shipping reward', () => {
    const base: ProgramTemplateValues = {
      promotion: {
        reward_ids: [clearCommand(), createCommand({ reward_type: 'discount' })],
      },
      coupons: { reward_ids: [clearCommand()] },
    };
    expect(applyShippingTemplateValues(base).promotion?.reward_ids).toEqual([
      clearCommand(),
      createCommand({ reward_type: 'shipping' }),
    ]);
    expect(base.promotion?.reward_ids).toHaveLength(2);
    expect(applyShippingTemplateValues(base).coupons?.reward_ids).toEqual([clearCommand()]);
  });
});

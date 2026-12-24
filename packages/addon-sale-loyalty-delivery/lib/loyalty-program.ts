// Pure overrides of odoo-old/addons/sale_loyalty_delivery/models/loyalty_program.py:
//   _program_type_default_values :10-18
//   get_program_templates        :20-28
//   _get_template_values         :30-38
//
// The caller supplies the base dictionaries from super() and applies their values.

import { clearCommand, createCommand, type CreateCommand, type ClearCommand } from './commands';

export type RewardCommand = CreateCommand | ClearCommand;

export interface ProgramTypeDefaultEntry {
  readonly reward_ids?: readonly RewardCommand[];
  readonly [key: string]: unknown;
}

export type ProgramTypeDefaults = Readonly<Record<string, ProgramTypeDefaultEntry>>;

export interface ProgramTemplateEntry {
  readonly description?: string;
  readonly [key: string]: unknown;
}

export type ProgramTemplates = Readonly<Record<string, ProgramTemplateEntry>>;

export interface ProgramTemplateValuesEntry {
  readonly reward_ids?: readonly RewardCommand[];
  readonly [key: string]: unknown;
}

export type ProgramTemplateValues = Readonly<Record<string, ProgramTemplateValuesEntry>>;

export const SHIPPING_PROGRAM_TYPE_DEFAULT_REWARD = {
  reward_type: 'shipping',
  required_points: 100,
} as const;

export const SHIPPING_PROMOTION_TEMPLATE_DESCRIPTION =
  'Automatic promotion: free shipping on orders higher than $50';

export const SHIPPING_PROMOTION_TEMPLATE_REWARDS: readonly RewardCommand[] = [
  clearCommand(),
  createCommand({ reward_type: 'shipping' }),
];

/** _program_type_default_values: append the 100-point free shipping reward to loyalty defaults. */
export function addShippingLoyaltyDefaultValues(base: ProgramTypeDefaults): ProgramTypeDefaults {
  const loyalty = base.loyalty;
  if (!loyalty) {
    return { ...base };
  }
  return {
    ...base,
    loyalty: {
      ...loyalty,
      reward_ids: [
        ...(loyalty.reward_ids ?? []),
        createCommand(SHIPPING_PROGRAM_TYPE_DEFAULT_REWARD),
      ],
    },
  };
}

/** get_program_templates: the promotion template advertises free shipping. */
export function applyShippingProgramTemplateDescription(base: ProgramTemplates): ProgramTemplates {
  if (!base.promotion) {
    return { ...base };
  }
  return {
    ...base,
    promotion: {
      ...base.promotion,
      description: SHIPPING_PROMOTION_TEMPLATE_DESCRIPTION,
    },
  };
}

/** _get_template_values: the promotion template creates a single shipping reward. */
export function applyShippingTemplateValues(base: ProgramTemplateValues): ProgramTemplateValues {
  if (!base.promotion) {
    return { ...base };
  }
  return {
    ...base,
    promotion: {
      ...base.promotion,
      reward_ids: [...SHIPPING_PROMOTION_TEMPLATE_REWARDS],
    },
  };
}

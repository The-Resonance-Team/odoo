// Pure ports of the loyalty.program template and program-type plumbing of
// Odoo 20. Source: odoo-old/addons/loyalty/models/loyalty_program.py (pinned
// 67611077d3ee): default_get :20-29, _compute_from_program_type :515-524,
// get_program_templates :599-657, _get_template_values :684-748 and
// create :749-762. The view action of create_from_template stays out of scope.

import { programTypeDefaultValues } from './program-defaults';
import type {
  ProgramDefaultRefs,
  ProgramType,
  ProgramTypeDefaults,
  ProgramTypeDefaultsMap,
} from './program-types';

/**
 * default_get (loyalty_program.py:20-29): the program-type defaults override
 * the base defaults, restricted to the requested fields.
 */
export function applyProgramTypeDefaults<T extends Record<string, unknown>>(
  baseDefaults: T,
  programType: ProgramType | false | null | undefined,
  fields: readonly string[],
  defaults: ProgramTypeDefaultsMap,
): T {
  if (!programType) {
    return baseDefaults;
  }
  const typeDefaults = defaults[programType] as Readonly<Record<string, unknown>> | undefined;
  if (!typeDefaults) {
    return baseDefaults;
  }
  const entries = Object.entries(typeDefaults).filter(([key]) => fields.includes(key));
  if (entries.length === 0) {
    return baseDefaults;
  }
  const result: Record<string, unknown> = { ...baseDefaults };
  for (const [key, value] of entries) {
    result[key] = value;
  }
  return result as T;
}

function one2manyCommands(defaults: {
  readonly clear?: true;
  readonly create?: readonly Readonly<Record<string, unknown>>[];
}): unknown[][] {
  const commands: unknown[][] = [];
  if (defaults.clear) {
    commands.push(['clear']);
  }
  for (const values of defaults.create ?? []) {
    commands.push(['create', values]);
  }
  return commands;
}

/**
 * The shared default_get body of loyalty.reward (loyalty_reward.py:17-35)
 * and loyalty.rule (loyalty_rule.py:14-32): the program type's command list
 * for the model must hold exactly two commands whose second one is a create,
 * and that create's values override the base defaults for the given fields.
 */
export function applyTypeDefaultsForModel<T extends Record<string, unknown>>(
  baseDefaults: T,
  programType: ProgramType | false | null | undefined,
  fields: readonly string[],
  defaults: ProgramTypeDefaultsMap,
  model: 'rule_ids' | 'reward_ids',
): T {
  if (!programType) {
    return baseDefaults;
  }
  const modelDefaults = defaults[programType]?.[model];
  if (!modelDefaults) {
    return baseDefaults;
  }
  const commands = one2manyCommands(modelDefaults);
  const second = commands[1];
  if (commands.length !== 2 || !second || second[0] !== 'create') {
    return baseDefaults;
  }
  const values = second[1] as Readonly<Record<string, unknown>>;
  const entries = Object.entries(values).filter(([key]) => fields.includes(key));
  if (entries.length === 0) {
    return baseDefaults;
  }
  const result: Record<string, unknown> = { ...baseDefaults };
  for (const [key, value] of entries) {
    result[key] = value;
  }
  return result as T;
}

export interface ProgramTypeWrite {
  readonly programType: ProgramType;
  readonly programIds: readonly bigint[];
  readonly values: ProgramTypeDefaults;
}

/**
 * _compute_from_program_type (loyalty_program.py:515-524): programs are
 * grouped by type (first-seen order) and each group is written the defaults of
 * its type.
 */
export function planProgramTypeWrites(
  programs: readonly { readonly id: bigint; readonly programType: ProgramType }[],
  defaults: ProgramTypeDefaultsMap,
): ProgramTypeWrite[] {
  const grouped = new Map<ProgramType, bigint[]>();
  for (const program of programs) {
    const ids = grouped.get(program.programType);
    if (ids) {
      ids.push(program.id);
    } else {
      grouped.set(program.programType, [program.id]);
    }
  }
  return [...grouped].map(([programType, programIds]) => ({
    programType,
    programIds,
    values: defaults[programType],
  }));
}

export interface TemplateDescriptor {
  readonly title: string;
  readonly description: string;
  readonly icon: string;
}

/**
 * get_program_templates (loyalty_program.py:599-657): the template picker
 * entries, gift/ewallet ones only in the gift_ewallet menu.
 */
export function getProgramTemplates(
  menuType: string | false | null | undefined,
): Record<string, TemplateDescriptor> {
  if (menuType === 'gift_ewallet') {
    return {
      gift_card: {
        title: 'Gift Card',
        description: 'Sell gift cards that people can use to buy products.',
        icon: 'gift_card',
      },
      ewallet: {
        title: 'eWallet',
        description: 'Add money to your eWallet to pay for future orders.',
        icon: 'ewallet',
      },
    };
  }
  return {
    promotion: {
      title: 'Promotional Program',
      description: 'Automatic promo: 10% off on orders higher than $50',
      icon: 'promotional_program',
    },
    promo_code: {
      title: 'Promo Code',
      description: 'Get 10% off on some products, with a code',
      icon: 'promo_code',
    },
    buy_x_get_y: {
      title: 'Buy X Get Y',
      description: 'Buy 2 products and get a third one for free',
      icon: '2_plus_1',
    },
    next_order_coupons: {
      title: 'Next Order Coupon',
      description: 'Send a coupon after an order, valid for next purchase',
      icon: 'coupons',
    },
    loyalty: {
      title: 'Loyalty Card',
      description: 'Win points with each purchase, and claim gifts',
      icon: 'loyalty_cards',
    },
    coupons: {
      title: 'Coupon',
      description: 'Generate and share unique coupons with your customers',
      icon: 'coupons',
    },
    fidelity: {
      title: 'Fidelity Card',
      description: 'Buy 10 products to get 10$ off on the 11th one',
      icon: 'fidelity_cards',
    },
  };
}

/**
 * _get_template_values (loyalty_program.py:684-748): the create values of each
 * template, keyed like get_program_templates. The action returned by
 * create_from_template is a view action and stays out of scope; the caller
 * decides on an unknown template id with `templateId in values`.
 */
export function getTemplateValues(
  refs: ProgramDefaultRefs,
): Record<string, Record<string, unknown>> {
  const defaults = programTypeDefaultValues(refs);
  const productIdsValue = refs.firstSaleProductId === null ? [] : [refs.firstSaleProductId];
  return {
    gift_card: { name: 'Gift Card', program_type: 'gift_card', ...defaults.gift_card },
    ewallet: { name: 'eWallet', program_type: 'ewallet', ...defaults.ewallet },
    loyalty: { name: 'Loyalty Cards', program_type: 'loyalty', ...defaults.loyalty },
    coupons: { name: 'Coupons', program_type: 'coupons', ...defaults.coupons },
    promotion: { name: 'Promotional Program', program_type: 'promotion', ...defaults.promotion },
    promo_code: { name: 'Discount code', program_type: 'promo_code', ...defaults.promo_code },
    buy_x_get_y: { name: '2+1 Free', program_type: 'buy_x_get_y', ...defaults.buy_x_get_y },
    next_order_coupons: {
      name: 'Next Order Coupons',
      program_type: 'next_order_coupons',
      ...defaults.next_order_coupons,
    },
    fidelity: {
      name: 'Fidelity Cards',
      program_type: 'loyalty',
      applies_on: 'both',
      trigger: 'auto',
      rule_ids: { create: [{ reward_point_mode: 'unit', product_ids: productIdsValue }] },
      reward_ids: {
        create: [
          {
            discount_mode: 'per_order',
            required_points: 11,
            discount_applicability: 'specific',
            discount_product_ids: productIdsValue,
            discount: 10,
          },
        ],
      },
    },
  };
}

/**
 * create (loyalty_program.py:749-762): `trigger_product_ids` is dropped from
 * incoming values unless the program is a gift card or eWallet, where it is a
 * visible field.
 */
export function sanitizeProgramCreateValues<T extends Record<string, unknown>>(vals: T): T {
  const programType = vals.program_type;
  if ('trigger_product_ids' in vals && programType !== 'gift_card' && programType !== 'ewallet') {
    const { trigger_product_ids: _dropped, ...rest } = vals;
    return rest as T;
  }
  return vals;
}

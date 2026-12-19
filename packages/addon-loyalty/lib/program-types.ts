// Pure ports of the loyalty.program type vocabulary of Odoo 20.
// Source: odoo-old/addons/loyalty/models/loyalty_program.py (pinned
// 67611077d3ee): _program_items_name :294-306. Recordsets, product searches
// and mail.template xmlids are replaced by the values the caller resolves;
// translated labels are the English source terms and translation itself stays
// in the caller.

export type ProgramType =
  | 'coupons'
  | 'gift_card'
  | 'loyalty'
  | 'promotion'
  | 'ewallet'
  | 'promo_code'
  | 'buy_x_get_y'
  | 'next_order_coupons';

export type AppliesOn = 'current' | 'future' | 'both';
export type Trigger = 'auto' | 'with_code';

/** One `fields.One2many` write: clear the existing lines, then create these. */
export interface One2manyDefaults {
  readonly clear?: true;
  readonly create?: readonly Readonly<Record<string, unknown>>[];
}

/** The fields _program_type_default_values sets for one program type. */
export interface ProgramTypeDefaults {
  readonly applies_on?: AppliesOn;
  readonly trigger?: Trigger;
  readonly portal_visible?: boolean;
  readonly portal_point_name?: string;
  readonly rule_ids?: One2manyDefaults;
  readonly reward_ids?: One2manyDefaults;
  readonly communication_plan_ids?: One2manyDefaults;
}

export type ProgramTypeDefaultsMap = Record<ProgramType, ProgramTypeDefaults>;

/** Every external value _program_type_default_values reads. */
export interface ProgramDefaultRefs {
  /** `product.product` search: first sale_ok product of the company. */
  readonly firstSaleProductId: bigint | null;
  /** `loyalty.mail_template_loyalty_card`, or no template. */
  readonly loyaltyCardMailTemplateId: bigint | null;
  /** `loyalty.mail_template_gift_card`, or no template. */
  readonly giftCardMailTemplateId: bigint | null;
  /** `loyalty.gift_card_product_50`, or no product. */
  readonly giftCardProductId: bigint | null;
  /** `loyalty.ewallet_product_50`, or no product. */
  readonly ewalletProductId: bigint | null;
  /** `company.currency_id.symbol`. */
  readonly currencySymbol: string;
  /** `str(uuid4())`, for the promo-code placeholder. */
  readonly uuid: string;
}

/** _program_items_name (loyalty_program.py:294-306): the plural item label. */
export const PROGRAM_ITEMS_NAME: Readonly<Record<ProgramType, string>> = {
  coupons: 'Coupons',
  promotion: 'Promos',
  gift_card: 'Gift Cards',
  loyalty: 'Loyalty Cards',
  ewallet: 'eWallets',
  promo_code: 'Discounts',
  buy_x_get_y: 'Promos',
  next_order_coupons: 'Coupons',
};

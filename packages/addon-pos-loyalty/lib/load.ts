// Pure ports of the pos_loyalty data-loading extensions of Odoo 20.
// Source: odoo-old/addons/pos_loyalty/models/ (pinned 67611077d3ee):
//   loyalty_card.py:_load_pos_data_fields      :23-25
//   loyalty_rule.py:_load_pos_data_fields      :43-47
//   pos_order_line.py:_load_pos_data_fields    :25-29
//   product_product.py:_load_pos_data_fields   :7-18
//   product_product.py:_load_pos_data_read     :20-32
//   product_template.py:_load_pos_metadata     :7-20
//   pos_config.py:_load_pos_data_read          :28-46
// The searches and payload records stay in the caller.

/** loyalty.card._load_pos_data_fields (loyalty_card.py:23-25). */
export function getCardLoadFields(): readonly string[] {
  return [
    'partner_id',
    'code',
    'points',
    'points_display',
    'program_id',
    'expiration_date',
    'write_date',
    'source_pos_order_id',
  ];
}

/** loyalty.rule._load_pos_data_fields (loyalty_rule.py:43-47). */
export function getRuleLoadFields(): readonly string[] {
  return [
    'program_id',
    'valid_product_ids',
    'currency_id',
    'reward_point_amount',
    'reward_point_mode',
    'minimum_qty',
    'minimum_amount',
    'minimum_amount_tax_mode',
    'mode',
    'code',
    'any_product',
    'promo_barcode',
  ];
}

/** pos.order.line._load_pos_data_fields extension (pos_order_line.py:25-29). */
export function getPosOrderLineFields(baseFields: readonly string[]): string[] {
  return [...baseFields, 'is_reward_line', 'reward_id', 'points_cost', 'card_id', 'gift_card_vals'];
}

/**
 * product.product._load_pos_data_fields (product_product.py:7-18): the base
 * fields plus all product tags plus the reward-domain fields that are real
 * product fields, so the client can evaluate the reward domains.
 */
export function getPosProductFields(input: {
  readonly baseFields: readonly string[];
  readonly rewardDomainFields: ReadonlySet<string>;
  readonly productFieldNames: ReadonlySet<string>;
}): string[] {
  const params = [...input.baseFields, 'all_product_tag_ids'];
  const missing = [...input.rewardDomainFields].filter((field) => !params.includes(field));
  params.push(...missing.filter((field) => input.productFieldNames.has(field)));
  return params;
}

/**
 * product.product._load_pos_data_read (product_product.py:20-32): a reward
 * product whose template is not loaded is flagged special, so the frontend
 * hides it. Templates are compared, but only each template's first variant is
 * marked (Odoo reads product_variant_id).
 */
export function getSpecialProductVariantIds(input: {
  readonly rewardProductTmplIds: readonly bigint[];
  readonly matchingTmplIds: readonly bigint[];
  readonly firstVariantIdByTmpl: ReadonlyMap<bigint, bigint>;
}): bigint[] {
  const hiddenTmplIds = input.rewardProductTmplIds.filter(
    (id) => !input.matchingTmplIds.includes(id),
  );
  const variantIds: bigint[] = [];
  for (const tmplId of hiddenTmplIds) {
    const variantId = input.firstVariantIdByTmpl.get(tmplId);
    if (variantId !== undefined && !variantIds.includes(variantId)) {
      variantIds.push(variantId);
    }
  }
  return variantIds.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * product_template._load_pos_metadata (product_template.py:7-20): the reward
 * and trigger products' templates are loaded even when a product-count limit
 * would drop them, restricted to readable records (the access check is the
 * caller's readableIds).
 */
export function getLoyaltyTmplIdsToLoad(input: {
  readonly rewardProductTmplIds: readonly bigint[];
  readonly triggerProductTmplIds: readonly bigint[];
  readonly readableIds: readonly bigint[];
}): bigint[] {
  const tmplIds = new Set<bigint>([...input.rewardProductTmplIds, ...input.triggerProductTmplIds]);
  return [...tmplIds]
    .filter((id) => input.readableIds.includes(id))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * pos.config._load_pos_data_read (pos_config.py:28-46): the templates of the
 * special loyalty products (gift card, eWallet) and of the eWallet programs'
 * trigger products, shown in the POS.
 */
export function getSpecialDisplayProductTmplIds(input: {
  readonly loyaltyProductIds: readonly bigint[];
  readonly ewalletTriggerProductIds: readonly bigint[];
  readonly tmplIdOfProduct: ReadonlyMap<bigint, bigint>;
}): bigint[] {
  const tmplIds = new Set<bigint>();
  for (const productId of [...input.loyaltyProductIds, ...input.ewalletTriggerProductIds]) {
    const tmplId = input.tmplIdOfProduct.get(productId);
    if (tmplId !== undefined) {
      tmplIds.add(tmplId);
    }
  }
  return [...tmplIds].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

// Public entry point: pure ports of the Odoo 20 pos_sale_loyalty glue behavior
// between POS sale orders and POS loyalty. Source:
// odoo-old/addons/pos_sale_loyalty (pinned 67611077d3ee).
//
// Odoo module `pos_sale_loyalty` (auto_install when `pos_sale` and
// `pos_loyalty` are both installed) prevents loyalty points from being
// double-counted when a sale order is settled in POS, carries reward-applied
// sale order lines into POS at their full quantity, and suppresses loyalty
// reward recomputation while a sale order is being settled.
//
// Implementation lives in lib/ and is private (packages/README.md). The OWL
// frontend components, RPC, ORM writes, record creation and tours are not
// ported; docs/diff/pos-sale-loyalty.md maps every method to ported, gap or
// out of scope.

export type { Id, MaybeId } from './lib/pos-sale-loyalty';
export {
  SALE_ORDER_LINE_POS_SALE_LOYALTY_FIELDS,
  countsForPoints,
  getConvertedQuantityFromSaleOrderLine,
  getPotentialRewards,
  getSaleOrderFields,
  shouldReapplyRewardsAfterSettle,
  shouldSuppressRewardUpdate,
} from './lib/pos-sale-loyalty';

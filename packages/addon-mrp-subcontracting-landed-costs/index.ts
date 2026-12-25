// Public entry point: pure port of Odoo 20 mrp_subcontracting_landed_costs
// (stock.landed.cost targeting for subcontracting receipts). Implementation
// lives in lib/ and is private (packages/README.md).
// docs/diff/mrp_subcontracting_landed_costs.md maps every method to a status:
// ported, gap or out of scope.

export type { TargetedMove } from './lib/targeted-moves';
export { getTargetedMoveIds } from './lib/targeted-moves';

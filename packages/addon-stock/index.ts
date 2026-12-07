// Public entry point: pure ports of Odoo 20 stock.move and stock.quant
// computes. Implementation lives in lib/ and is private (packages/README.md).
// Reservation, valuation, lot/serial creation and ORM/DML are not ported.

export type {
  MoveLineQuantity,
  MoveQuantityInput,
  ProductAvailabilityInput,
  QuantityProductUomInput,
} from './lib/stock-move';
export {
  computeMoveQuantity,
  computeProductAvailability,
  computeQuantityProductUom,
} from './lib/stock-move';

export type { QuantAvailableQuantityInput } from './lib/stock-quant';
export {
  computeAvailableQuantity,
  computeInventoryQuantityAutoApply,
  computeInventoryQuantitySet,
} from './lib/stock-quant';

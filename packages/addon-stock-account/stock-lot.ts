// Public entry point: pure ports of the Odoo 20 stock.lot valuation computes.
// Implementation lives in lib/stock-lot.ts and is private.

export type {
  LotCostMethod,
  LotCostUpdate,
  LotCostUpdateInput,
  LotStandardPriceUpdateInput,
  LotValue,
  LotValueInput,
} from './lib/stock-lot';
export {
  buildLotCostUpdate,
  computeLotStandardPriceUpdate,
  computeLotValue,
} from './lib/stock-lot';

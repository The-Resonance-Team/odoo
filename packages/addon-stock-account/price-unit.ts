// Public entry point: pure ports of the Odoo 20 stock_account unit-price
// decisions (stock move price units and COGS). Implementation lives in
// lib/stock-account.ts, lib/stock-move-price.ts and lib/cogs.ts and is private.
//
// Each function is the one canonical port of its Odoo method; the root entry
// point exports the same functions.

export type { PriceUnitMove, PriceUnitOptions } from './lib/stock-account';
export { computePriceUnit } from './lib/stock-account';

export type {
  DeliveryPriceMove,
  DeliveryPriceUnitInput,
  DropshipPriceMove,
  PreviousCompanyValueInput,
  ReturnValueInput,
  StdPriceValueInput,
  ValuePart,
} from './lib/stock-move-price';
export {
  computePriceUnitDelivery,
  computePriceUnitDropshipped,
  getValueFromPreviousCompany,
  getValueFromReturns,
  getValueFromStdPrice,
} from './lib/stock-move-price';

export type { CogsQtyInput, CogsValueInput } from './lib/cogs';
export { computeCogsQty, computeCogsValue } from './lib/cogs';

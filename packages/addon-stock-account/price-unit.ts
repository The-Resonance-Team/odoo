// Public entry point: pure ports of the Odoo 20 stock_account unit-price
// decisions (stock move price units and COGS). Implementation lives in
// lib/price-unit.ts and lib/cogs.ts and is private.

export type {
  DeliveryMove,
  DeliveryPriceUnitInput,
  PriceUnitInput,
  PriceUnitMove,
  PriceUnitProduct,
  ValueFromPreviousCompanyInput,
  ValueFromReturnsInput,
  ValueFromStdPriceInput,
} from './lib/price-unit';
export {
  computePriceUnit,
  computePriceUnitDelivery,
  computePriceUnitDropshipped,
  computeValueFromPreviousCompany,
  computeValueFromReturns,
  computeValueFromStdPrice,
} from './lib/price-unit';

export type { CogsQtyInput, CogsValueInput } from './lib/cogs';
export { computeCogsQty, computeCogsValue } from './lib/cogs';

// Public entry point: pure ports of Odoo 20 website_event_booth_sale sale and
// product behavior. Implementation lives in lib/ and is private
// (packages/README.md). docs/diff/website_event_booth_sale.md maps every
// method. The registration and price entry points are ./registration and
// ./price.

export { getProductTypesAllowZeroPrice } from './lib/product-template';

export { computeBoothLineNameShort } from './lib/sale-order-line';

export type {
  BoothLineValuesResult,
  BoothOrderLineUpdateInput,
  BoothOrderLineValuesInput,
  BoothQuantityResult,
  BoothQuantityUpdate,
  BoothRef,
  BoothRegistrationCommand,
  CartLineBooths,
} from './lib/sale-order';
export {
  filterCartLinesByPendingBooths,
  prepareBoothOrderLineUpdateValues,
  prepareBoothOrderLineValues,
  verifyBoothQuantityUpdate,
} from './lib/sale-order';

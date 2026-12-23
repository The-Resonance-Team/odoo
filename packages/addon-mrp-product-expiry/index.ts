// Public entry point: pure ports of Odoo 20 mrp_product_expiry, the
// manufacturing side of the product-expiry confirmation (mrp.production and the
// expiry.picking.confirmation wizard). Implementation lives in lib/ and is
// private (packages/README.md). Views, the wizard record, ORM/DML and
// translations are not ported; docs/diff/mrp_product_expiry.md maps every
// method to ported, out of scope or unknown.

export type {
  ExpiredContextInput,
  ExpiredLotsActionInput,
  ExpiredLotsCheckInput,
  RawMoveLineLot,
} from './lib/mrp-production';
export {
  buildExpiredLotsAction,
  computeExpiredContext,
  computeExpiredLotIds,
  computeExpiredLotsCheck,
  computePreButtonMarkDone,
} from './lib/mrp-production';

export type {
  DescriptiveFields,
  DescriptiveFieldsInput,
  ExpiryDescription,
} from './lib/confirm-expiry';
export { computeConfirmContext, computeDescriptiveFields } from './lib/confirm-expiry';

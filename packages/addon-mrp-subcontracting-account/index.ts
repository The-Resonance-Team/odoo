// Public entry point: pure ports of Odoo 20 mrp_subcontracting_account
// (product BoM-cost subcontract seller addition and mrp.production extra cost
// from a subcontract reception). Implementation lives in lib/ and is private
// (packages/README.md). docs/diff/mrp_subcontracting_account.md maps every
// method to a status: ported, out of scope or unknown.

// product (lib/product.ts)
export type { SubcontractSeller } from './lib/product';
export { computeSubcontractBomPrice, computeSubcontractSellerPriceAddition } from './lib/product';

// mrp.production (lib/mrp-production.ts)
export type { SubcontractExtraCostInput } from './lib/mrp-production';
export { computeSubcontractExtraCost } from './lib/mrp-production';

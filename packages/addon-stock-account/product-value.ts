// Public entry point: pure ports of the Odoo 20 product.value computes.
// Implementation lives in lib/product-value.ts and is private.

export type { ProductValueAdjustmentInput } from './lib/product-value';
export { computeProductValueAdjustment, computeProductValuePriceUnit } from './lib/product-value';

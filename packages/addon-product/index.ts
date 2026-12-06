// Public entry point: pure ports of Odoo 20 product master-data behavior.
// Implementation lives in lib/ and is private (packages/README.md).

export type {
  SetVariantFieldInput,
  SetVariantValuesInput,
  VariantAssignment,
  VariantFieldInput,
  VariantId,
  VariantTemplateWrite,
  VariantTemplateWriteInput,
  VariantValue,
  VariantValues,
} from './lib/variant';
export {
  computeProductVariantCount,
  computeProductVariantId,
  computeStandardPrice,
  computeTemplateFieldFromVariantField,
  computeVolume,
  computeWeight,
  setProductVariantField,
  setStandardPrice,
  setTemplateFieldFromVariant,
  setVolume,
  setWeight,
} from './lib/variant';

export type { ProductUomFields } from './lib/uom';
export { getAvailableUoms, getMainUom, getVariantAvailableUoms, hasMultipleUoms } from './lib/uom';

export type {
  AttributeValuePriceExtra,
  PriceComputeInput,
  PricelistPriceContext,
  PricelistRuleFields,
} from './lib/pricing';
export {
  computePricelistItemPrice,
  computeProductLstPrice,
  computeProductPriceExtra,
  getTemplateAttributesExtraPrice,
  getVariantAttributesExtraPrice,
  isDiscountRule,
  priceCompute,
} from './lib/pricing';

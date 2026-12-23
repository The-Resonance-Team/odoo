// Public entry point: pure ports of Odoo 20 sale_margin behavior (line and
// order margin computes, the margin onchanges, the template line purchase
// price forwarding and the JS short labels). Implementation lives in lib/ and
// is private (packages/README.md). The ORM fields, views, report, data and
// assets are not ported; docs/diff/sale_margin.md maps every method.

export type {
  MarginLineInput,
  PurchasePriceInput,
  TemplateLineMarginValuesInput,
} from './lib/sale-order-line';
export {
  computeLineMargin,
  computeLineMarginPercent,
  computeLinePurchasePrice,
  computeMarginDiscount,
  computeMarginProductQty,
  computeMarginSubtotal,
  MARGIN_PERCENT_PRECISION,
  SALE_ORDER_LINE_MARGIN_FIELDS,
  withTemplateLinePurchasePrice,
} from './lib/sale-order-line';

export type {
  MarginOnchangeInput,
  MarginOnchangeResult,
  MarginPercentOnchangeInput,
} from './lib/onchange';
export {
  computePriceInclTaxes,
  MARGIN_100_DISCOUNT_ERROR,
  MARGIN_100_PERCENT_COST_ERROR,
  planMarginOnchange,
  planMarginPercentOnchange,
} from './lib/onchange';

export type {
  ExtraTotalFieldGroup,
  ExtraTotalFieldLine,
  OrderMarginValues,
} from './lib/sale-order';
export {
  appendMarginExtraTotalField,
  computeOrderMargin,
  formatPythonFixed0,
  marginTotalFieldLabel,
  SALE_ORDER_MARGIN_FIELDS,
} from './lib/sale-order';

export type { TemplateOrderLineValuesInput } from './lib/sale-order-template-line';
export {
  prepareTemplateOrderLineValues,
  SALE_ORDER_TEMPLATE_LINE_MARGIN_FIELDS,
} from './lib/sale-order-template-line';

export type { MarginShortLabels } from './lib/short-labels';
export { marginShortLabels } from './lib/short-labels';

// Public entry point: pure ports of Odoo 20 l10n_in_boe (the Indian Bill of
// Entry wizard's move checks, transfers, assessable values, line amounts and
// the BOE bill, landed cost and valuation values). Implementation lives in
// lib/ and is private (packages/README.md). docs/diff/l10n-in-boe.md maps
// every method to ported, gap or out of scope.

export type {
  BoeBillValues,
  BoeDutyProductInfo,
  BoeInvoiceLine,
  BoeInvoiceLineValues,
  BoeLandedCostLineValues,
  BoeLandedCostValues,
  BoeLineAmountInput,
  BoeLineAmounts,
  BoeLineForSubmit,
  BoeLineValues,
  BoeLineValuesInput,
  BoeMove,
  BoeMoveDefaults,
  BoePicking,
  BoeShippingBillValues,
  BoeStockMove,
  BoeTaxGroup,
  BoeTaxGroups,
  BoeValuationAdjustmentLineValues,
  BoeValuationLineSource,
  BoeWizardAction,
  BoeWizardActionContext,
  BoeWizardLineData,
  BoeWizardTotals,
} from './lib/types';

export {
  boeWizardAction,
  checkValidBoeMoves,
  isBoeEligible,
  moveDefaults,
  OVERSEAS_GST_TREATMENT,
  selectValidPickingIds,
} from './lib/move';

export type { BoeDomain } from './lib/domains';
export { pickingDomain, PURCHASE_TAX_DOMAIN } from './lib/domains';

export type { BoeCurrencyRateInput } from './lib/currency-rate';
export { invoiceCurrencyRate } from './lib/currency-rate';

export { computeBoeLineValues, wizardTotals } from './lib/line-values';

export { computeLineAmounts } from './lib/line-amounts';

export {
  buildBoeBillValues,
  buildBoeInvoiceLineValues,
  buildBoeLandedCostValues,
  buildValuationAdjustmentLines,
  checkCostMethods,
  groupBoeTaxes,
  LANDED_COST_COST_METHOD_ERROR,
  shippingBillValues,
} from './lib/submit';

export type { BoeDutyProductValues } from './lib/duty-product';
export { CUSTOM_DUTY_PRODUCT_XMLID, customDutyProductValues } from './lib/duty-product';

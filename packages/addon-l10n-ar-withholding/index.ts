/**
 * Public entry point: pure ports of Odoo 20 l10n_ar_withholding (withholding
 * tax computation, partner regime helpers, validation, domain builders and
 * chart-template payload). Implementation lives in lib/ and is private
 * (packages/README.md). The ORM wiring, data loading, views and reports are
 * out of scope.
 */

export type { Domain, DomainLeaf, TaxUse, WithholdingTaxType } from './lib/types';

export {
  EARNINGS_TAX_TYPES,
  checkWithholdingTaxTypeAlignment,
  cleanRegimeVals,
  isEarningsRegime,
} from './lib/tax-regime';
export type {
  EarningsTaxType,
  WithholdingRegimeVals,
  WithholdingTaxAlignmentValues,
} from './lib/tax-regime';

export {
  computeEarningsScale,
  computeEarningsScaleLine,
  earningsScaleLineFixedAmount,
  earningsScaleLineFromAmount,
  earningsScaleTaxAmount,
} from './lib/earnings-scale';
export type { ComputedEarningsScaleLine, EarningsScaleLine } from './lib/earnings-scale';

export { AR_EARNINGS_SCALES, NORMAL_SCALE, SCALE_119 } from './lib/earnings-scales';
export type { EarningsScale } from './lib/earnings-scales';

export { applyWithholdingTax } from './lib/withholding-tax';
export type { WithholdingTaxApplication } from './lib/withholding-tax';

export { computeArWithholdingAmount, isArPurchaseWithholding } from './lib/withholding-line';
export type {
  ArWithholdingAmountInput,
  ArWithholdingAmountResult,
  ArWithholdingLineValues,
} from './lib/withholding-line';

export {
  accumulatePeriodValues,
  checkPartnerTaxDates,
  companyParentOfDomain,
  monthBounds,
  partnerTaxRegimeDomain,
  periodAccumulationDomains,
} from './lib/partner';
export type {
  CompanyHierarchy,
  PartnerTaxDates,
  PartnerTaxRegimeSearch,
  PeriodAccumulationDomains,
  PeriodAccumulationSearch,
  PeriodAccumulationTax,
} from './lib/partner';

export {
  amountFromWithholdings,
  checkWithholdingLineSequenceNumber,
  computeActionableErrors,
  computeWithholdingHideName,
  computeWithholdingOutstandingAccount,
  defaultWithhold,
  withholdingOutstandingAccountRef,
} from './lib/payment';
export type {
  ActionableError,
  ActionableErrors,
  ActionableErrorsValues,
  MoveWithholdingResidual,
  PaymentWithholdingCheckValues,
  PaymentWithholdingLineRef,
  WithholdMode,
  WithholdingOutstandingAccountValues,
} from './lib/payment';

export {
  amountsEqualAtRounding,
  arPercentagePaidFactor,
  computeWithholdingBaseAmount,
  convergeAmountToCheckTotal,
  diffRegimeWithholdingLines,
} from './lib/payment-register';
export type {
  ArPaidFactorValues,
  ConvergeAmountResult,
  ConvergeAmountValues,
  RegimeWithholdingLineRef,
  RegimeWithholdingLinesDiff,
  WithholdingBaseAmountMove,
  WithholdingBaseAmountValues,
} from './lib/payment-register';

export { AR_WITHHOLDING_COMPANY_DEFAULTS } from './lib/chart-template';

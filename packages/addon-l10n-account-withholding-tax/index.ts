/**
 * Public entry point: pure ports of Odoo 20 l10n_account_withholding_tax (the
 * generic withholding tax addon): tax configuration, placeholder sequencing,
 * withholding line amounts, the withholding tax domain, the withholding line
 * diff and journal-item payload, and the payment / payment register / move /
 * product computes. Implementation lives in lib/ and is private
 * (packages/README.md). The tax computation itself is @odoo/pkg-tax's; ORM
 * fields, computes and onchanges, data loading, views and reports are out of
 * scope.
 */

export type {
  CompanyHierarchy,
  Domain,
  DomainLeaf,
  PaymentType,
  PlaceholderType,
  TaxUse,
  WithholdMode,
} from './lib/types';

export {
  checkWithholdingTaxAmountType,
  computeTaxLabel,
  onchangeAmount,
  onchangeIsWithholdingTax,
} from './lib/account-tax';
export type {
  WithholdingTaxLabelValues,
  WithholdingTaxOnchangeResult,
  WithholdingTaxOnchangeValues,
} from './lib/account-tax';

export {
  checkBaseAmount,
  checkWithholdingAccount,
  computeAmount,
  computeBaseAmount,
  computeDefaultAccountId,
  computeOriginalAmounts,
  computeWithholdingTypeTaxUse,
  isRefund,
} from './lib/withholding-line';
export type {
  WithholdingAccountValues,
  WithholdingAmountValues,
  WithholdingBaseAmountValues,
  WithholdingOriginalAmountValues,
  WithholdingOriginalAmounts,
} from './lib/withholding-line';

export {
  computePlaceholderType,
  needUpdatePlaceholders,
  updatePlaceholders,
} from './lib/placeholder';
export type {
  PlaceholderLineValues,
  PlaceholderUpdate,
  SequenceLookup,
  WithholdingSequence,
} from './lib/placeholder';

export { prepareWithholdingLinesCommands, withholdingGroupingKey } from './lib/withholding-lines';
export type {
  ExistingWithholdingLine,
  PrepareWithholdingLinesCommandsValues,
  WithholdingCommand,
  WithholdingGroupingKey,
  WithholdingGroupingKeyFields,
  WithholdingLineCreateValues,
  WithholdingSourceAmounts,
} from './lib/withholding-lines';

export { prepareWithholdingAmlValues } from './lib/withholding-aml';
export type {
  PrepareWithholdingAmlValues,
  WithholdingAmlBaseGroupingKey,
  WithholdingAmlBaseLineUpdate,
  WithholdingAmlBaseValue,
  WithholdingAmlTaxLine,
  WithholdingAmlTaxValue,
  WithholdingAmlValue,
  WithholdingTranslate,
} from './lib/withholding-aml';

export { prepareWithholdingBaseLine } from './lib/withholding-base-line';
export type {
  WithholdingBaseLineResult,
  WithholdingBaseLineValues,
  WithholdingManualTaxAmounts,
} from './lib/withholding-base-line';

export {
  companyParentOfDomain,
  computeDisplayWithholding,
  computeHideTaxBaseAccount,
  filterWithholdingTaxes,
  getWithholdingTaxDomain,
  matchesWithholdingTaxDomain,
} from './lib/withholding-tax';
export type { DisplayWithholdingValues, WithholdingTaxRef } from './lib/withholding-tax';

export {
  checkPaymentMethodLineApplies,
  checkSinglePayment,
  collectLiquidityAccountIds,
  computePaymentPaidFactor,
  computeWithholdingAmount,
  computeWithholdingHideName,
  computeWithholdingNetAmount,
  getTriggerFieldsToSynchronize,
  isWithholdEntry,
  onchangeWithholdingLineIds,
  partitionWithholdPayments,
  shouldPrepareMoveWithholdingLines,
  shouldSkipLiquidityLines,
} from './lib/payment';
export type { WithholdingOnchangeValues } from './lib/payment';

export {
  checkCreatePaymentValues,
  checkSinglePaymentRegister,
  computeRegisterAmount,
  computeRegisterOutstandingAccount,
  computeRegisterPaidFactor,
  computeRegisterWithholdingNetAmount,
  getDefaultWithhold,
  journalDecision,
  restrictAvailableJournalsToGeneral,
  shouldHidePaymentDifference,
  totalAmountInWizardCurrency,
  withholdingLineCopyValues,
  withholdingLinesAction,
} from './lib/payment-register';
export type { JournalDecision, WizardPaymentTermLine } from './lib/payment-register';

export {
  computeDeductedWithholdingAmount,
  computeResidualWithholdingAmount,
  computeWithholdingNetResidualAmount,
  computeWithholdingTotalAmount,
  prepareProductBaseLineWithholding,
  reconciledInfoIsWithhold,
} from './lib/move';
export type {
  DeductedWithholdingValues,
  ProductBaseLineWithholdingResult,
  ProductBaseLineWithholdingValues,
  WithholdingMoveValues,
  WithholdingPartialGroup,
} from './lib/move';

export { constructTaxString } from './lib/product';
export type { TaxStringResult, TaxStringValues } from './lib/product';

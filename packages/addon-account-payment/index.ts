// Public entry point: pure ports of Odoo 20 account_payment behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/account-payment.md maps every method to ported, gap or out of scope.

export type {
  PaymentMethodInformation,
  PaymentMethodLineNameInput,
  PaymentMethodProviderInput,
  PaymentMethodLineProvider,
  PaymentMethodLineUnlinkCheck,
} from './lib/payment-method';
export {
  mergePaymentMethodInformation,
  computePaymentMethodLineName,
  computePaymentProviderId,
  checkPaymentMethodLineUnlink,
} from './lib/payment-method';

export type {
  TokenSearch,
  PaymentSuitableTokenInput,
  OnchangeTokenInput,
  RegisterSuitableTokenInput,
  RegisterTokenIdInput,
} from './lib/payment-token';
export {
  computeUseElectronicPaymentMethod,
  computePaymentSuitableTokenSearch,
  computeOnchangePaymentTokenId,
  computeRegisterSuitableTokenSearch,
  computeRegisterPaymentTokenId,
} from './lib/payment-token';

export type {
  JournalDomainTerm,
  PricelistProvider,
  AvailableProviderFilter,
  ChartOutstandingAccounts,
  OutstandingAccountInput,
  PaymentMethodLineRef,
  EnsurePaymentMethodLineInput,
  EnsurePaymentMethodLinePlan,
} from './lib/payment-provider';
export {
  getPaymentProviderJournalDomain,
  filterProvidersByPricelist,
  computePaymentMethodOutstandingAccountId,
  planEnsurePaymentMethodLine,
} from './lib/payment-provider';

export type {
  PartnerBankRef,
  AvailablePartnerBankInput,
  PartnerBankIdInput,
  ShowRequirePartnerBankInput,
  ShowRequirePartnerBank,
  PartnerBankTrust,
  BatchBankCheck,
  PartnerBankTrustInput,
  PartnerBankTrustResult,
} from './lib/partner-bank';
export {
  computeAvailablePartnerBankIds,
  computePartnerBankId,
  computeShowRequirePartnerBank,
  checkPartnerBankTrust,
} from './lib/partner-bank';

export type {
  RegisterLineResiduals,
  WizardValuesInput,
  WizardValues,
  BatchJournalCandidate,
  RegisterJournalInput,
  RegisterPaymentMethodLine,
  RegisterPaymentMethodLineInput,
  RegisterCurrencyInput,
  RegisterMoveLabel,
} from './lib/payment-register';
export {
  isFromSiblingCompanies,
  computeRegisterWizardValues,
  selectBatchJournal,
  computeRegisterJournalId,
  computeRegisterPaymentMethodLineId,
  computeRegisterCurrencyId,
  computeRegisterCommunication,
  computeRegisterGroupPayment,
} from './lib/payment-register';

export type {
  ShowPaymentDifferenceInput,
  PaymentDifferenceInput,
  WriteoffExchangeInput,
} from './lib/payment-difference';
export {
  computeShowPaymentDifference,
  computePaymentDifference,
  computePaymentDifferenceHandling,
  computeWriteoffIsExchangeAccount,
} from './lib/payment-difference';

export type {
  SupportRefund,
  RefundAmountAvailableInput,
  RefundTransactionRef,
  RefundWizardValues,
  RefundAmountCheck,
  PaymentMethodRefundSupport,
} from './lib/payment-refund';
export {
  computeAmountAvailableForRefund,
  computeRefundsCount,
  computeRefundWizardValues,
  checkRefundAmount,
  computeRefundedAmount,
  computeDefaultAmountToRefund,
  computeSupportRefund,
  computeHasPendingRefund,
} from './lib/payment-refund';

export type {
  PaymentToTransact,
  PaymentTransactionCheck,
  PreparePaymentTransactionValuesInput,
  InvoiceRef,
  ReferencePrefixInput,
  ShouldCreatePaymentInput,
  TransactionPaymentValuesInput,
  PaymentMemoUpdateInput,
  PaymentMemoUpdate,
} from './lib/payment-transaction';
export {
  computeTransactionUuid,
  checkPaymentTransaction,
  preparePaymentTransactionValues,
  computeReferencePrefix,
  shouldCreatePayment,
  prepareTransactionPaymentValues,
  computePaymentMemoUpdate,
} from './lib/payment-transaction';

export type {
  MoveTransactionRef,
  MovePaymentInput,
  OnlinePaymentErrorCode,
  OpenInstallmentInput,
  NextPaymentValues,
  OpenInstallment,
  DefaultPaymentLinkValues,
  DefaultPaymentLinkInput,
} from './lib/account-move-payment';
export {
  computeAuthorizedTransactionIds,
  computeTransactionCount,
  computeAmountPaid,
  hasToBePaid,
  getOnlinePaymentErrorCodes,
  computeDefaultPaymentLinkValues,
} from './lib/account-move-payment';

export type { LinkedPaymentProvider, JournalUnlinkCheck } from './lib/account-journal';
export { checkJournalUnlink } from './lib/account-journal';

export type {
  InstallmentRef,
  ConvertAmount,
  WizardCurrencyInput,
  TotalAmountsToPay,
  TotalAmountsInput,
} from './lib/payment-amounts';
export { convertToWizardCurrency, getTotalAmountsToPay } from './lib/payment-amounts';

export type {
  InstallmentsMode,
  RegisterAmountInput,
  InstallmentsModeInput,
  EarlyPaymentDiscountModeInput,
  OnchangeCustomAmountInput,
  CustomAmountValues,
  OnchangeCurrencyInput,
} from './lib/payment-register-amounts';
export {
  computeRegisterAmount,
  computeInstallmentsMode,
  computeEarlyPaymentDiscountMode,
  computeOnchangeCustomAmount,
  computeOnchangeCurrencyAmount,
  computeOnchangePaymentDateAmount,
} from './lib/payment-register-amounts';

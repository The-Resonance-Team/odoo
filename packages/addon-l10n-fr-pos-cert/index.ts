/**
 * Public entry point of the France POS certification port (`l10n_fr_pos_cert`).
 * Implementation is private under lib/ (packages/README.md).
 */
export { PosCertError } from './lib/errors';
export type { PosCertErrorCode } from './lib/errors';
export type { Domain, FieldType, FieldValue, Id } from './lib/types';

export {
  LINE_FIELDS,
  ORDER_FIELDS_BEFORE_17_4,
  ORDER_FIELDS_FROM_17_4,
  orderFieldsFor,
} from './lib/hash-fields';
export type { LineField, OrderField } from './lib/hash-fields';

export {
  fieldValueToString,
  pythonFloatString,
  pythonListString,
  relationalValueToString,
} from './lib/python-values';
export { orderHashValues, orderStringToHash } from './lib/hash-string';
export type { HashLineInput, HashOrderInput } from './lib/hash-string';
export { computeOrderHash, newOrderHash } from './lib/hash';
export type { PreviousOrderHash } from './lib/hash';

export { computePreviousOrders, previousOrderSearchDomain } from './lib/previous-order';
export type { SecureOrderRef } from './lib/previous-order';

export {
  checkFiscalPositionWrite,
  checkLineWrite,
  checkOrderUnlink,
  checkOrderWrite,
  shouldSecureOrder,
} from './lib/write-guards';
export type { LineWriteState, OrderWriteDecision, OrderWriteInput } from './lib/write-guards';

export {
  assertClosingImmutable,
  closingAmounts,
  closingInterval,
  closingName,
  formatOdooDateTime,
  planClosing,
} from './lib/closing';
export type {
  ClosingAmounts,
  ClosingFrequency,
  ClosingInterval,
  ClosingOrder,
  ClosingOrderRef,
  ClosingPlan,
  ClosingPlanInput,
  PreviousClosing,
} from './lib/closing';

export {
  INTEGRITY_ORDER,
  integrityOrderDomain,
  integrityReportValues,
  verifyHashChain,
} from './lib/integrity';
export type { ChainOrder, HashChainCheck, HashIntegrityReport } from './lib/integrity';

export {
  isGiftCardOrEWalletLine,
  receiptShowsHash,
  receiptShowsOldUnitPrice,
  receiptShowsStandardUnitPrice,
  showOldUnitPriceFrontend,
  showOldUnitPriceReceipt,
} from './lib/receipt';
export type {
  FrontendConfigInput,
  FrontendLineInput,
  ReceiptConfigInput,
  ReceiptLineInput,
  ReceiptLineVisibilityInput,
} from './lib/receipt';

export {
  FRENCH_POS_COUNTRY_CODES,
  canCancelClosing,
  canEditPayment,
  checkFrenchPosCountry,
  isFrenchPosCountry,
  missingCountryAlert,
  openFrontendPlan,
  openUiDecision,
  sessionIsOutdated,
  sessionLimitDate,
} from './lib/pos-config';
export type {
  FrenchCountryCheck,
  OpenFrontendPlan,
  OpenUiInput,
  SessionFlags,
  SessionOutdatedInput,
} from './lib/pos-config';

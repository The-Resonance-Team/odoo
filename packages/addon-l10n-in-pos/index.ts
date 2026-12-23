/**
 * Public entry point of the India Point-of-Sale localization: the pure
 * behavior of Odoo 20's `l10n_in_pos` addon. Implementation is private under
 * lib/ (packages/README.md); each function cites the Odoo source it ports.
 */
export { andDomains } from './lib/domain';
export type { Domain, DomainLeaf } from './lib/domain';

export {
  addPosGstrSections,
  gstrSectionForLine,
  isPosClosingOrReversalLine,
} from './lib/gstr-section';
export type {
  GstrSection,
  GstrSectionLine,
  GstrTaxTagIds,
  PosClosingMoveLine,
} from './lib/gstr-section';

export { hsnSummaryTable } from './lib/hsn-summary';
export type {
  HsnBaseLineInput,
  HsnBaseLineWithDetails,
  HsnGstTaxType,
  HsnSummary,
  HsnSummaryItem,
  HsnTaxInput,
} from './lib/hsn-summary';

export {
  MISSING_HSN_PRODUCT_ACTION_XMLID,
  hsnCodeForLine,
  missingHsnBaseDomain,
  missingHsnDomains,
  missingHsnProductActionDomain,
  missingHsnProductLineDomain,
  missingHsnProductSearchDomain,
} from './lib/hsn';
export type { MissingHsnDomains } from './lib/hsn';

export { availableQrMethods, qrCodeGenerationParams, upiQrCodeValue } from './lib/payment';
export type { QrGenerationParams, QrMethod, UpiQrInput, UpiQrResult } from './lib/payment';

export {
  accountTaxPosFields,
  joinUrl,
  posBillDomain,
  posConfigQuantitiesSet,
  posOrderLinePosFields,
  posPaymentMethodPosFields,
  posPaymentMethodRead,
  productTemplatePosFields,
  resCompanyPosFields,
} from './lib/pos-data';
export type {
  PosPaymentReadRecord,
  PosPaymentReadRecordWithIcons,
  QrPaymentIcon,
} from './lib/pos-data';

export {
  groupingFunction,
  moveLineValsFromBaseLine,
  prepareAccountMoveLineData,
  prepareBaseLinesWithHsn,
} from './lib/order';
export type {
  HsnBaseLineValues,
  PosLineRef,
  PosMoveLineData,
  PosOrderLineHsn,
  PosValueDict,
} from './lib/order';

export {
  buildReceiptHsnData,
  hsnSummaryColumns,
  receiptTitle,
  showHsnSummary,
  showLineHsn,
} from './lib/receipt';
export type {
  FormattedHsnSummary,
  FormattedHsnSummaryItem,
  ReceiptHsnData,
  ReceiptTitleInput,
} from './lib/receipt';

export { attachHsnToReversalCommands, gstSessionTagPlan } from './lib/session';
export type {
  ClosingMoveLine,
  GstSessionInput,
  GstSessionTagPlan,
  ReversalCommand,
  ReversalVals,
  TaxIdsCommand,
} from './lib/session';

export { l10nInStateForMove, needsL10nInState } from './lib/account-move';
export type { PosMoveStateInput } from './lib/account-move';

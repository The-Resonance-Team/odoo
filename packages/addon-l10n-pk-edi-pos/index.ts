// Public Pakistan FBR Point of Sale entry point: pure ports of Odoo 20's
// l10n_pk_edi_pos payload values, line selection, validation and answer
// handling. Implementation lives in lib/ and is private (packages/README.md).
// The ORM models, views, receipts, assets, HTTP client and data files are not
// ported; docs/diff/l10n-pk-edi-pos.md maps every method to Ported, Gap or Out
// of scope.

export { FBR_DONE_STATES, FBR_PAYMENT_CODES, FBR_STATES } from './lib/types';
export type { PkCheckCode, PkCheckError } from './lib/lines';
export type {
  PkCompany,
  PkCurrency,
  PkFbrPaymentCode,
  PkFbrState,
  PkOrderIdentity,
  PkPartner,
  PkPaymentMethod,
  PkPosConfig,
  PkPosLine,
  PkPosOrder,
  PkPosPayment,
  PkPosProduct,
  PkTax,
  PkTaxOrGroup,
} from './lib/types';

export { SANDBOX_TOKEN_PARAM, pkPosCredentials } from './lib/credentials';
export type { PkCredentials } from './lib/credentials';

export {
  pkIsDone,
  pkIsRefundOrNegative,
  pkOrderUsin,
  pkPosMode,
  pkResendable,
  pkShouldSendOnPaid,
} from './lib/order';

export { pkCashPaymentMethodCode, pkPaymentMode, pkServiceFeeProductIds } from './lib/payment';

export { pkIsFurtherTax } from './lib/further-tax';

export {
  pkCheckData,
  pkCheckLines,
  pkFeeLines,
  pkReportedLines,
  pkUntaxedLines,
  pkWrongWayLines,
} from './lib/lines';

export {
  pkBaseLinesTaxDetails,
  pkLineDetails,
  pkPosBaseLines,
  pkSaleBase,
  pkTaxRate,
} from './lib/tax';
export type { PkFbrItem } from './lib/tax';

export { pkDateTimeString, pkGeneratePayload } from './lib/payload';
export type { PkFbrPayload } from './lib/payload';

export { pkPayloadJson } from './lib/json';

export {
  pkDownloadablePayload,
  pkFailureValues,
  pkParseResponse,
  pkPayloadDownloadAction,
  pkSubmissionOutcome,
  pkSuccessMessage,
  pkSuccessValues,
  pkUnexpectedError,
} from './lib/response';
export type {
  PkFbrAcceptedResponse,
  PkFbrResponse,
  PkFailureValues,
  PkSubmissionOutcome,
  PkSuccessValues,
  PkUrlAction,
} from './lib/response';

export { pkPaidSendPlan, pkResendPlans, pkSendPlan } from './lib/send';
export type { PkSendPlan } from './lib/send';

export { pkInvoiceQr, pkQrCodeSrc } from './lib/account-move';
export { pkReceiptQrValue } from './lib/receipt';
export { POS_FBR_SETTINGS_FIELDS } from './lib/settings';

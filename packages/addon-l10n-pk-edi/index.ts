// Public Pakistan FBR e-invoicing entry point: pure ports of Odoo 20's
// l10n_pk_edi payload builders, export decisions and response parsing.
// Implementation lives in lib/ and is private (packages/README.md). The ORM
// models, views, reports, HTTP clients and the sandbox fixture data are not
// ported; docs/diff/l10n-pk-edi.md maps every method to Ported, Gap or Out of scope.

export type { SelectionEntry } from './lib/selections';
export {
  FBR_UOM_CODE_OTHERS,
  PK_EDI_STATUSES,
  PK_EXTRA_EDI_LABELS,
  PK_FBR_CUSTOMER_STATUSES,
  PK_FBR_UOM_CODES,
  PK_IAP_ERROR_MESSAGES,
  PK_PROVINCE_FBR_NAMES,
  PK_SALE_TYPES,
  PK_SALE_TYPE_RATE_OVERRIDES,
  fbrCustomerStatusLabel,
  fbrUomLabel,
  saleTypeLabel,
} from './lib/selections';

export { jsonFloatRound, rateTag } from './lib/float';

export type { PkTaxDetail, PkTaxFlags, PkTaxGroup, PkTaxGroupTotals, PkTaxValues } from './lib/tax';
export {
  aggregatePkTaxDetails,
  computePkLineTaxValues,
  pkTaxValues,
  pkTotalTaxGroup,
} from './lib/tax';

export type {
  PkCurrency,
  PkInvoiceLineInput,
  PkInvoiceLinePayload,
  PkLineRateInput,
} from './lib/line-payload';
export {
  buildPkInvoiceLine,
  buildPkInvoiceLines,
  formatPkHsCode,
  isPkInvoiceLine,
  pkLineRate,
} from './lib/line-payload';

export type { PkDebitOrigin, PkInvoicePayload, PkInvoicePayloadInput } from './lib/invoice-payload';
export { buildPkInvoicePayload, karachiTimeOfDay, pkInvoiceType } from './lib/invoice-payload';

export type {
  PkAuthTokenInput,
  PkDefaultEnableInput,
  PkEdiStatus,
  PkProductEdiDefaults,
} from './lib/decisions';
export {
  pkAuthToken,
  pkDebitNoteValues,
  pkDefaultEnable,
  pkEdiApplicability,
  pkIsTestMode,
  pkLineProductDefaults,
  pkPartnerEdiEnabled,
  pkShowResetToDraft,
  pkStatusAfterDraft,
  pkStatusAfterSend,
} from './lib/decisions';

export type {
  PkCustomerCheckInput,
  PkCustomerCheckResult,
  PkFbrCustomerStatus,
  PkRegistrationResponse,
  PkVatRegistrationResult,
} from './lib/partner';
export {
  checkFbrCustomerStatus,
  checkVatRegistration,
  fbrCustomerStatusFromRegistrationType,
} from './lib/partner';

export type {
  PkErrorResponse,
  PkFbrError,
  PkFbrInvoiceStatus,
  PkFbrResponse,
  PkFbrValidationResponse,
  PkParsedResponse,
  PkResponseOutcome,
  PkSendErrorPayload,
} from './lib/response';
export {
  composePkErrorResponse,
  escapePkHtml,
  iapErrorCode,
  mapIapError,
  parsePkResponse,
  pkResponseMessage,
  pkResponseOutcome,
  pkSendErrorPayload,
} from './lib/response';

export type {
  PkAlertLevel,
  PkCompanyValidationInput,
  PkErrorTuple,
  PkMoveValidationInput,
  PkPartnerValidationInput,
  PkProductValidationInput,
  PkUomValidationInput,
} from './lib/validation';
export {
  pkCompanyError,
  pkMoveError,
  pkPartnerError,
  pkProductError,
  pkUomError,
} from './lib/validation';

export type {
  PkAlert,
  PkAlertAction,
  PkCompanyRecord,
  PkExportAlertsInput,
  PkMoveRecord,
  PkPartnerRecord,
  PkProductRecord,
  PkRecordError,
  PkUomRecord,
} from './lib/export-check';
export {
  collectPkExportAlerts,
  groupPkAlerts,
  hasPkExtraEdi,
  mergePkAlerts,
  pkCompanyExportCheck,
  pkMoveExportCheck,
  pkPartnerExportCheck,
  pkProductExportCheck,
  pkUomExportCheck,
} from './lib/export-check';

export type { PkSroItemRecord, PkSroNameRecord } from './lib/sro';
export {
  SRO_ITEM_NAME_ERROR,
  duplicateSroItemNameError,
  duplicateSroNamesError,
  sroItemNameTaken,
} from './lib/sro';

export type { PkScenarioCompanyInput } from './lib/scenario';
export {
  missingPkScenarioFields,
  pkScenariosWhitelisted,
  preparePkScenarioPayload,
} from './lib/scenario';

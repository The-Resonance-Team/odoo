// Public entry point: pure ports of Odoo 20 l10n_eu_account_vies (VIES VAT
// validation decisions, IAP request values, webhook and uninstall plans).
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/l10n-eu-account-vies.md maps every method to ported, gap or out
// of scope.

export type { ViesStatus, ViesStatusUpdate } from './lib/status';
export { viesStatusUpdate } from './lib/status';

export type {
  ImportContext,
  ParentCompanyViesPlan,
  PerformViesValidationInput,
  VatRequiredValidInput,
} from './lib/partner';
export {
  hasVat,
  performViesValidation,
  planParentCompanyVies,
  shouldResetViesOnImport,
  vatRequiredValid,
  viesCommercialFields,
} from './lib/partner';

export type {
  ViesGroupPartner,
  ViesPartnerParent,
  ViesPartnerRecord,
  ViesPartnerUpdate,
  ViesValidityPlanInput,
  ViesVatGroup,
} from './lib/vies-validity';
export { groupPartnersByVat, planViesUpdate, planViesValidity } from './lib/vies-validity';

export type {
  IapViesCredentials,
  IapViesCredentialsInput,
  IapViesEndpointInput,
  ViesUpdatePayloadInput,
  ViesValidityPayloadInput,
} from './lib/iap';
export {
  buildViesUpdatePayload,
  buildViesValidityPayload,
  planIapViesCredentials,
  resolveIapViesEndpoint,
  viesCheckStatus,
  viesUpdateStatuses,
  VIES_CHECK_UPDATE_PATH,
  VIES_CHECK_VALIDITY_PATH,
  VIES_CLIENT_IDENTIFIER_KEY,
  VIES_CLIENT_TOKEN_KEY,
  VIES_DATABASE_UUID_KEY,
  VIES_DUMMY_IDENTIFIER,
  VIES_DUMMY_TOKEN,
  VIES_ENDPOINT_KEY,
  VIES_IAP_PROD_ENDPOINT,
  VIES_IAP_TEST_ENDPOINT,
  VIES_INVALID_ENDPOINT,
  VIES_WEBHOOK_PATH,
} from './lib/iap';

export type { ViesWebhookPlan } from './lib/webhook';
export { planViesWebhookUpdate, VIES_WEBHOOK_TOKEN_MISMATCH } from './lib/webhook';

export type { DomainLeaf } from './lib/fiscal-position';
export {
  companyDomain,
  hasForeignFiscalPositionDomain,
  HAS_FOREIGN_FISCAL_POSITION_LIMIT,
} from './lib/fiscal-position';

export type { ViesUninstallPlan } from './lib/uninstall';
export { viesUninstallPlan } from './lib/uninstall';

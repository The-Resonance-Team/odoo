// Public entry point: pure ports of Odoo 20 auth_totp_portal behavior.
// Implementation lives in lib/ and is private (packages/README.md). The
// res.users model, portal QWeb views, assets, browser interactions, RPC
// services, dialogs, tours and translations are not ported;
// docs/diff/auth_totp_portal.md maps every method to ported, out of scope or
// unknown.

export { PORTAL_SECURITY_URL, getTotpInviteUrl } from './lib/invite-url';

export { TOTP_CODE_INPUT, TOTP_WIZARD_FIELDS, fixupViewBody, fromField } from './lib/wizard-view';
export type {
  FixedViewBody,
  TotpFieldOptions,
  TotpWizardFieldName,
  TotpWizardRecord,
  ViewAttribute,
  ViewElementNode,
  ViewNode,
  ViewNodeInput,
  ViewTextNode,
} from './lib/wizard-view';

export { TOTP_ERROR_FALLBACKS, totpErrorMessage } from './lib/errors';
export type { TotpErrorFallbacks } from './lib/errors';

export {
  INTERACTION_REGISTRY_CATEGORY,
  TOTP_PORTAL_INTERACTIONS,
  planRevokeAllTrustedDevices,
  planRevokeTrustedDevice,
  planTotpDisable,
  planTotpEnable,
  planTotpEnableWizard,
  planTotpWizardRead,
  shouldReloadAfterEnableWizard,
} from './lib/interactions';
export type { OdooRpcCall, PortalInteraction } from './lib/interactions';

export {
  TOTP_CONFIRMATION_DIALOG_DEFAULTS,
  TOTP_CONFIRMATION_DIALOG_SELECTORS,
} from './lib/dialog';

import { isPkCountry } from './country';

/**
 * `l10n_pk.iap_endpoint` system parameter value
 * (l10n_pk/data/ir_config_data.xml:3-6).
 */
export const PK_IAP_ENDPOINT = 'https://iap-services.odoo.com';

/** The e-invoicing module whose state drives the onboarding button. */
export const PK_EDI_MODULE = 'l10n_pk_edi';

/** Server action that installs l10n_pk_edi on click (data/ir_actions_server_data.xml). */
export const PK_EDI_ACTIVATE_ACTION_XMLID = 'l10n_pk.action_l10n_pk_edi_activate';

/** Account settings action the installed branch lands on. */
export const PK_ACCOUNT_CONFIG_ACTION_XMLID = 'account.action_account_config';

/** Inputs of `_get_onboarding_action_data` (models/account_journal.py:7-26). */
export interface PkOnboardingInput {
  readonly countryCode: string | null;
  /** Whether `ir.module.module._get('l10n_pk_edi')` found a module record. */
  readonly ediModuleExists: boolean;
  /** `edi_module.state`; 'installed' is the only state the source inspects. */
  readonly ediModuleState: string;
  /** Whether the `l10n_pk.action_l10n_pk_edi_activate` xmlid resolves. */
  readonly activateActionAvailable: boolean;
}

/**
 * The decision `_get_onboarding_action_data` makes, without views or actions.
 *
 * `super` is the base journal onboarding the source delegates to for a
 * non-PK journal, a missing module record or a missing server action; the
 * generic account implementation is not ported here (it lives with
 * addon-account), so the caller decides what to do with it.
 */
export type PkOnboardingDecision =
  | { readonly kind: 'super' }
  | { readonly kind: 'activate'; readonly title: 'Activate E-Invoicing' }
  | {
      readonly kind: 'settings';
      readonly title: 'E-Invoicing Settings';
      readonly actionXmlid: typeof PK_ACCOUNT_CONFIG_ACTION_XMLID;
    };

/**
 * `account.journal._get_onboarding_action_data` (models/account_journal.py:7-26).
 *
 * A non-PK journal, an absent l10n_pk_edi module record or an absent activation
 * action falls back to super; an uninstalled module offers "Activate
 * E-Invoicing"; an installed one offers "E-Invoicing Settings" pointing at the
 * account settings action. The English source strings are returned untranslated.
 */
export function pkOnboardingDecision(input: PkOnboardingInput): PkOnboardingDecision {
  if (!isPkCountry(input.countryCode) || !input.ediModuleExists) return { kind: 'super' };
  if (input.ediModuleState !== 'installed') {
    if (!input.activateActionAvailable) return { kind: 'super' };
    return { kind: 'activate', title: 'Activate E-Invoicing' };
  }
  return {
    kind: 'settings',
    title: 'E-Invoicing Settings',
    actionXmlid: PK_ACCOUNT_CONFIG_ACTION_XMLID,
  };
}

/** The client action dict `_l10n_pk_edi_action_activate` returns (models/res_company.py:30-41). */
export interface PkEdiActivationAction {
  readonly type: 'ir.actions.client';
  readonly tag: 'reload';
  readonly params: { readonly action_id: number };
}

/**
 * `res.company._l10n_pk_edi_action_activate` return value
 * (models/res_company.py:30-41): a client reload carrying the account settings
 * action id. Installing the module is ORM work and stays out of the port; the
 * caller passes the resolved action id.
 */
export function pkEdiActivationAction(actionId: number): PkEdiActivationAction {
  return { type: 'ir.actions.client', tag: 'reload', params: { action_id: actionId } };
}

/**
 * The hostname `_get_iap_server_ip` would resolve
 * (models/res_company.py:22-28): `urlsplit(endpoint).hostname`.
 *
 * Returns null when the endpoint has no hostname (Python's
 * urlsplit(...).hostname is None for an empty or netloc-less value). The
 * socket.gethostbyname lookup and its error handling are network behavior
 * and are not ported.
 */
export function pkIapEndpointHostname(endpoint: string): string | null {
  if (endpoint === '') return null;
  try {
    return new URL(endpoint).hostname || null;
  } catch {
    return null;
  }
}

/**
 * The user-facing error of `action_refresh_l10n_pk_iap_server_ip`
 * (models/res_config_settings.py:10-16) when the IP did not resolve, else null.
 */
export function pkIapRefreshError(serverIp: string | null | undefined): string | null {
  if (serverIp) return null;
  return 'Could not resolve the address of the Odoo IAP service. Please try again later.';
}

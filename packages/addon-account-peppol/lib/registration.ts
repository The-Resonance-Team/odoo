// Pure ports of the Odoo 20 account_peppol registration wizard.
// Source: odoo-old/addons/account_peppol/wizard/peppol_registration.py
//   _compute_peppol_eas_endpoint           :112-124
//   _compute_peppol_identifier            :126-134
//   _onchange_peppol_endpoint             :138-142
//   _compute_parent_company_id           :164-167
//   _compute_display_use_parent_connection_selection :169-172
//   _compute_use_parent_connection_selection :174-180
//   _compute_use_parent_connection       :182-188
//   _compute_selected_company_id         :190-196
//   _compute_edi_user_id                 :198-201
//   _compute_peppol_warnings              :203-248
//   _compute_smp_registration_external_provider :255-266
//   _compute_peppol_can_connect_data      :268-278
//   _get_peppol_eas_selection             :280-285
//   _branch_with_same_address            :287-294
//   _ensure_mandatory_fields             :296-308
//   _ensure_pdp_not_sent_through_peppol  :310-319
//   _ensure_can_connect                  :360-377
//   _decode_connect_token                :390-403
//   _get_company_details                 :463-477
//   button_register_peppol_participant notifications :515-533
// The wizard record, the HTTP calls, the token signing and the ORM writes are
// the caller's.

import { computeAvailableRoutingSchemes } from '@odoo/addon-account-edi-ubl-cii';
import { PEPPOL_PROXY_STATE_SELECTION } from './selections';

/** Odoo's single_email_re (odoo/tools/mail.py:804). */
export const SINGLE_EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,63}$/;

/** _compute_peppol_identifier (peppol_registration.py:126-134). */
export function computePeppolIdentifier(
  eas: string | null | undefined,
  endpoint: string | null | undefined,
): string | false {
  return eas && endpoint ? `${eas}:${endpoint}` : false;
}

/**
 * _compute_peppol_eas_endpoint (peppol_registration.py:112-124): the company's
 * routing identifier, else the partner's preferred identifier; a French
 * company always uses EAS 0225.
 */
export function computePeppolEasEndpoint(input: {
  readonly routingIdentifier?: string | null;
  readonly routingScheme?: string | null;
  readonly routingEndpoint?: string | null;
  readonly preferredIdentifier?: {
    readonly scheme?: string | null;
    readonly value?: string | null;
  } | null;
  readonly isFrenchCompany: boolean;
}): { readonly eas: string | null; readonly endpoint: string | null } {
  let eas: string | null;
  let endpoint: string | null;
  if (input.routingIdentifier) {
    eas = input.routingScheme ?? null;
    endpoint = input.routingEndpoint ?? null;
  } else {
    eas = input.preferredIdentifier?.scheme ?? null;
    endpoint = input.preferredIdentifier?.value ?? null;
  }
  if (input.isFrenchCompany) {
    eas = '0225';
  }
  return { eas, endpoint };
}

/** _onchange_peppol_endpoint (peppol_registration.py:138-142): keep alphanumerics only. */
export function cleanPeppolEndpoint(endpoint: string | null | undefined): string | null {
  if (!endpoint) {
    return endpoint ?? null;
  }
  return endpoint.replaceAll(/[^\p{L}\p{N}]/gu, '');
}

/** _compute_parent_company_id (peppol_registration.py:164-167). */
export function computeParentCompanyId(
  companyId: number,
  parentCompanyId: number | null | undefined,
): number {
  return parentCompanyId || companyId;
}

/** _compute_display_use_parent_connection_selection (peppol_registration.py:169-172). */
export function computeDisplayUseParentConnectionSelection(
  companyId: number,
  parentCompanyId: number,
): boolean {
  return companyId !== parentCompanyId;
}

/** _compute_use_parent_connection_selection (peppol_registration.py:174-180). */
export function computeUseParentConnectionSelection(
  displaySelection: boolean,
  parentCanSend: boolean,
): 'use_parent' | 'use_self' {
  if (displaySelection) {
    return parentCanSend ? 'use_parent' : 'use_self';
  }
  return 'use_self';
}

/** _compute_use_parent_connection (peppol_registration.py:182-188). */
export function computeUseParentConnection(
  displaySelection: boolean,
  selection: 'use_parent' | 'use_self',
): boolean {
  return displaySelection && selection === 'use_parent';
}

/** _compute_selected_company_id (peppol_registration.py:190-196). */
export function computeSelectedCompanyId(
  useParent: boolean,
  parentCompanyId: number,
  companyId: number,
): number {
  return useParent ? parentCompanyId : companyId;
}

/** _compute_edi_user_id (peppol_registration.py:198-201). */
export function computeEdiUserId(
  proxyUsers: readonly { readonly id: number; readonly proxyType?: string | null }[],
): number | null {
  return proxyUsers.find((user) => user.proxyType === 'peppol')?.id ?? null;
}

/** _compute_smp_registration_external_provider (peppol_registration.py:255-266). */
export function computeSmpRegistration(isCompanyOnPeppol: boolean): boolean {
  return !isCompanyOnPeppol;
}

/** _compute_peppol_can_connect_data (peppol_registration.py:268-278) display flags. */
export function computePeppolCanConnectDisplay(connectVals: {
  readonly auth_required?: boolean;
  readonly available_auths?: Readonly<Record<string, unknown>>;
}): { readonly displayItsmeLogin: boolean; readonly displayNoAuthButtons: boolean } {
  const availableAuths = connectVals.available_auths ?? {};
  return {
    displayItsmeLogin: Boolean(availableAuths.itsme || availableAuths.generic),
    displayNoAuthButtons: !connectVals.auth_required,
  };
}

/** _get_peppol_eas_selection (peppol_registration.py:280-285). */
export function getPeppolEasSelection(input: {
  readonly selections: readonly (readonly [string, string])[];
  readonly deprecatedSchemes: ReadonlySet<string>;
  readonly currentScheme?: string | null;
}): string[] {
  return computeAvailableRoutingSchemes(input);
}

/** _branch_with_same_address (peppol_registration.py:287-294). */
export function isBranchWithSameAddress(input: {
  readonly useParentConnection: boolean;
  readonly companyId: number;
  readonly parentCompanyId: number;
  readonly peppolIdentifier: string | false;
  readonly parentRoutingIdentifier?: string | null;
}): boolean {
  return Boolean(
    !input.useParentConnection &&
    input.companyId !== input.parentCompanyId &&
    input.peppolIdentifier &&
    input.peppolIdentifier === input.parentRoutingIdentifier,
  );
}

function proxyStateLabel(state: string | null | undefined): string {
  const entry = PEPPOL_PROXY_STATE_SELECTION.find(([value]) => value === state);
  return entry?.[1] ?? String(state ?? '');
}

export interface MandatoryFieldsInput {
  readonly selectedCompanyFiscalCountryCode?: string | null;
  readonly contactEmail?: string | null;
  readonly phoneNumber?: string | null;
  readonly peppolEas?: string | null;
  readonly peppolEndpoint?: string | null;
  readonly branchWithSameAddress: boolean;
  readonly companyProxyState?: string | null;
}

/**
 * _ensure_mandatory_fields (peppol_registration.py:296-308): the first failing
 * requirement, as Odoo's ValidationError message, or null.
 */
export function validateMandatoryFields(input: MandatoryFieldsInput): string | null {
  if (!input.selectedCompanyFiscalCountryCode) {
    return 'Please select a country for your company.';
  }
  if (!input.contactEmail || !input.phoneNumber) {
    return 'Contact email and phone number are required.';
  }
  if (!SINGLE_EMAIL_RE.test(input.contactEmail)) {
    return 'Please make sure the Contact email is a valid email address.';
  }
  if (!input.peppolEas || !input.peppolEndpoint) {
    return 'Peppol Address should be provided.';
  }
  if (input.branchWithSameAddress) {
    return 'Peppol ID should be different from main company.';
  }
  if (input.companyProxyState !== 'not_registered') {
    return `Cannot register a user with a ${proxyStateLabel(input.companyProxyState)} application`;
  }
  return null;
}

/** _ensure_pdp_not_sent_through_peppol (peppol_registration.py:310-319): true means redirect to the PDP module. */
export function shouldRedirectToPdp(peppolEas: string | null | undefined): boolean {
  return peppolEas === '0225';
}

export interface CanConnectVals {
  readonly identifier_invalid?: {
    readonly code?: string;
    readonly example?: string | null;
  } | null;
  readonly db_invalid?: boolean;
  readonly auth_required?: boolean;
  readonly available_auths?: Readonly<Record<string, unknown>>;
}

/**
 * _ensure_can_connect (peppol_registration.py:360-377): the first failing
 * connection check as its UserError message, or null.
 */
export function validateCanConnect(
  canConnectVals: CanConnectVals | null | undefined,
  selectedAuth?: string | null,
): string | null {
  if (!canConnectVals) {
    return 'Could not connect to Proxy Server.';
  }
  const identifierInvalid = canConnectVals.identifier_invalid;
  if (identifierInvalid) {
    if (identifierInvalid.code === 'IDENTIFIER_NOT_ON_PEPPOL') {
      return 'Your identifier you entered is invalid for Peppol.';
    }
    if (identifierInvalid.code === 'IDENTIFIER_INCORRECT_FORMAT') {
      const example = identifierInvalid.example
        ? ` Expected format: ${identifierInvalid.example}.`
        : '';
      return `Your identifier does not have a valid format.${example}`;
    }
    return 'Your identifier is invalid.';
  }
  if (canConnectVals.db_invalid) {
    return 'The database you are trying to connect to is not suitable for Peppol.';
  }
  if (!selectedAuth && canConnectVals.auth_required) {
    return 'You need to authenticate to continue.';
  }
  if (selectedAuth && !canConnectVals.available_auths?.[selectedAuth]) {
    return 'Selected authentication method is not available.';
  }
  return null;
}

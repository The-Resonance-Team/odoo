// Pure ports of the Odoo 20 account_peppol res.company behavior.
// Source: odoo-old/addons/account_peppol/models/res_company.py
//   _get_active_peppol_parent_company     :71-83
//   _reset_peppol_configuration          :88-108
//   _get_einvoicing_network_name         :138-141
//   _get_einvoicing_identifier_name      :143-146
//   _peppol_is_french_company            :148-158
//   _check_peppol_purchase_journal_id    :166-169
//   _compute_peppol_parent_company_id    :187-200
//   _compute_peppol_purchase_journal_id  :202-209
//   _inverse_peppol_purchase_journal_id  :211-228
//   _compute_account_peppol_contact_email :230-234
//   _compute_peppol_can_send             :247-254
//   _peppol_modules_document_types       :256-276
//   _peppol_supported_document_types     :278-284
//   _get_peppol_edi_mode                 :286-292
//   _get_peppol_proxy_type               :348-353
// and odoo-old/addons/account_peppol/models/res_config_settings.py:44-65,108-110.
// The ORM writes, the searches and the fields are the caller's; the functions
// return values and plans.

import { FR_AND_OVERSEAS_TERRITORIES, PEPPOL_CAN_SEND_STATES } from './selections';

/** _get_einvoicing_network_name (res_company.py:138-141). */
export function getEinvoicingNetworkName(): string {
  return 'Peppol';
}

/** _get_einvoicing_identifier_name (res_company.py:143-146). */
export function getEinvoicingIdentifierName(): string {
  return 'Peppol EAS and/or Endpoint identifier';
}

/**
 * _peppol_is_french_company (res_company.py:148-158): a French or overseas
 * fiscal country, or a French routing scheme.
 */
export function peppolIsFrenchCompany(input: {
  readonly fiscalCountryCode?: string | null;
  readonly routingScheme?: string | null;
}): boolean {
  return Boolean(
    (input.fiscalCountryCode && FR_AND_OVERSEAS_TERRITORIES.includes(input.fiscalCountryCode)) ||
    (input.routingScheme && ['0225', '0009', '9957', '0002'].includes(input.routingScheme)),
  );
}

/** _check_peppol_purchase_journal_id (res_company.py:166-169). */
export function checkPeppolPurchaseJournalId(
  journalType: string | null | undefined,
): string | null {
  if (journalType && journalType !== 'purchase') {
    return 'A purchase journal must be used to receive Peppol documents.';
  }
  return null;
}

/**
 * _compute_peppol_parent_company_id (res_company.py:187-200): walking the
 * ancestors from the closest one up, the first parent whose routing
 * identifier equals the company's (or any parent when the company has none)
 * becomes the Peppol parent. Ancestors are ordered root first, closest last.
 */
export function computePeppolParentCompanyId(input: {
  readonly routingIdentifier?: string | null;
  readonly ancestors: readonly {
    readonly id: number;
    readonly routingIdentifier?: string | null;
  }[];
}): number | null {
  for (const parent of [...input.ancestors].reverse()) {
    if (
      (input.routingIdentifier && input.routingIdentifier === parent.routingIdentifier) ||
      (!input.routingIdentifier && parent.routingIdentifier)
    ) {
      return parent.id;
    }
  }
  return null;
}

/**
 * _get_active_peppol_parent_company (res_company.py:71-83): the closest
 * ancestor that can send, or none.
 */
export function getActivePeppolParentCompany(
  ancestors: readonly { readonly id: number; readonly peppolCanSend: boolean }[],
): number | null {
  for (const parent of [...ancestors].reverse()) {
    if (parent.peppolCanSend) {
      return parent.id;
    }
  }
  return null;
}

/**
 * _compute_peppol_purchase_journal_id (res_company.py:202-209): keep the
 * journal; when empty and able to send, take the first purchase journal. The
 * caller marks the chosen journal as the Peppol one.
 */
export function computePeppolPurchaseJournalId(input: {
  readonly currentJournalId?: number | null;
  readonly canSend: boolean;
  readonly purchaseJournalIds: readonly number[];
}): number | null {
  if (input.currentJournalId) {
    return input.currentJournalId;
  }
  if (input.canSend) {
    return input.purchaseJournalIds[0] ?? null;
  }
  return input.currentJournalId ?? null;
}

/**
 * _inverse_peppol_purchase_journal_id (res_company.py:211-218): clear the
 * Peppol flag of every purchase journal of the company, then set it on the
 * selected one.
 */
export function planPeppolPurchaseJournalInverse(input: {
  readonly selectedJournalId?: number | null;
  readonly purchaseJournals: readonly { readonly id: number; readonly isPeppolJournal: boolean }[];
}): { readonly toReset: number[]; readonly toSet: number | null } {
  return {
    toReset: input.purchaseJournals
      .filter((journal) => journal.isPeppolJournal)
      .map((journal) => journal.id),
    toSet: input.selectedJournalId ?? null,
  };
}

export interface PeppolResetPlan {
  readonly proxyState: 'not_registered';
  readonly migrationKey: null;
  readonly externalProvider?: null;
  readonly routingIdentifier?: null;
  readonly contactEmail?: null;
  readonly phoneNumber?: null;
  readonly recomputeContactEmail: boolean;
  readonly recomputePhoneNumber: boolean;
}

/**
 * _reset_peppol_configuration (res_company.py:88-108): always unregister and
 * drop the migration key; a full reset also clears the provider, routing and
 * contact values and recomputes email and phone.
 */
export function resetPeppolConfigurationPlan(soft = false): PeppolResetPlan {
  if (soft) {
    return {
      proxyState: 'not_registered',
      migrationKey: null,
      recomputeContactEmail: false,
      recomputePhoneNumber: false,
    };
  }
  return {
    proxyState: 'not_registered',
    migrationKey: null,
    externalProvider: null,
    routingIdentifier: null,
    contactEmail: null,
    phoneNumber: null,
    recomputeContactEmail: true,
    recomputePhoneNumber: true,
  };
}

/** _compute_account_peppol_contact_email (res_company.py:230-234). */
export function computeAccountPeppolContactEmail(
  current: string | null | undefined,
  email: string | null | undefined,
): string | null {
  return current || email || null;
}

/** _compute_peppol_can_send (res_company.py:247-254). */
export function computePeppolCanSend(
  proxyState: string | null | undefined,
  canSendStates: readonly string[] = PEPPOL_CAN_SEND_STATES,
): boolean {
  return Boolean(proxyState && canSendStates.includes(proxyState));
}

/**
 * _get_peppol_edi_mode (res_company.py:286-292): the demo EAS forces 'demo',
 * then the proxy user's mode, then the configuration parameter, then 'prod'.
 */
export function getPeppolEdiMode(input: {
  readonly routingScheme?: string | null;
  readonly temporaryEas?: string | null;
  readonly peppolUserEdiMode?: string | null;
  readonly configParam?: string | null;
}): string {
  const identifier = input.temporaryEas || input.routingScheme;
  const demoIfDemoIdentifier = identifier === 'odemo' ? 'demo' : false;
  return demoIfDemoIdentifier || input.peppolUserEdiMode || input.configParam || 'prod';
}

/** _get_peppol_proxy_type (res_company.py:348-353): the proxy user's type or 'peppol'. */
export function getPeppolProxyType(proxyUserType: string | null | undefined): string {
  return proxyUserType || 'peppol';
}

/** _get_proxy_identification (account_edi_proxy_user.py:251-258) for Peppol. */
export function getProxyIdentification(
  routingIdentifier: string | null | undefined,
):
  | { readonly ok: true; readonly value: string }
  | { readonly ok: false; readonly message: string } {
  if (!routingIdentifier) {
    return { ok: false, message: "Please fill in the company's routing identification." };
  }
  return { ok: true, value: routingIdentifier };
}

/**
 * _peppol_modules_document_types (res_company.py:256-276): the document
 * types registered by each module. Other modules extend it at runtime.
 */
export const PEPPOL_MODULES_DOCUMENT_TYPES: Readonly<
  Record<string, Readonly<Record<string, string>>>
> = {
  default: {
    'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2::Invoice##urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0::2.1':
      'Peppol BIS Billing UBL Invoice V3',
    'urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2::CreditNote##urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0::2.1':
      'Peppol BIS Billing UBL CreditNote V3',
    'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2::Invoice##urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:selfbilling:3.0::2.1':
      'Peppol BIS Self-Billing UBL Invoice V3',
    'urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2::CreditNote##urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:selfbilling:3.0::2.1':
      'Peppol BIS Self-Billing UBL CreditNote V3',
    'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2::Invoice##urn:cen.eu:en16931:2017#compliant#urn:fdc:nen.nl:nlcius:v1.0::2.1':
      'SI-UBL 2.0 Invoice',
    'urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2::CreditNote##urn:cen.eu:en16931:2017#compliant#urn:fdc:nen.nl:nlcius:v1.0::2.1':
      'SI-UBL 2.0 CreditNote',
    'urn:oasis:names:specification:ubl:schema:xsd:ApplicationResponse-2::ApplicationResponse##urn:fdc:peppol.eu:poacc:trns:invoice_response:3::2.1':
      'Peppol Invoice Response transaction 3.0',
  },
};

/**
 * _peppol_supported_document_types (res_company.py:278-284): every module's
 * document identifiers flattened into identifier -> document name.
 */
export function peppolSupportedDocumentTypes(
  modules: Readonly<
    Record<string, Readonly<Record<string, string>>>
  > = PEPPOL_MODULES_DOCUMENT_TYPES,
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const identifiers of Object.values(modules)) {
    Object.assign(result, identifiers);
  }
  return result;
}

/**
 * _compute_peppol_participation_role (res_config_settings.py:57-65): sender is
 * sending only, smp_registration and receiver are sending and receiving.
 */
export function computePeppolParticipationRole(state: string | null | undefined): string | false {
  if (state === 'sender') {
    return 'sending_only';
  }
  if (state === 'smp_registration' || state === 'receiver') {
    return 'sending_and_receiving';
  }
  return false;
}

/** _compute_peppol_purchase_journal_required (res_config_settings.py:108-110). */
export function computePeppolPurchaseJournalRequired(state: string | null | undefined): boolean {
  return state === 'smp_registration' || state === 'receiver';
}

/** _compute_peppol_use_parent_company (res_config_settings.py:44-55). */
export function computePeppolUseParentCompany(input: {
  readonly companyId: number;
  readonly parentCompanyId: number | null;
  readonly companyCanSend: boolean;
  readonly parentCanSend: boolean;
}): boolean {
  return Boolean(
    input.parentCompanyId !== null &&
    input.companyId !== input.parentCompanyId &&
    input.companyCanSend &&
    input.parentCanSend,
  );
}

// Pure ports of the Odoo 20 account_peppol account.move.send decisions.
// Source: odoo-old/addons/account_peppol/models/account_move_send.py
//   _get_default_sending_methods     :18-29
//   _get_peppol_what_is_peppol_alert :42-73
//   _get_alerts                     :88-150
//   _get_peppol_document_params     :152-192
//   _get_default_invoice_edi_format :194-199
//   _get_mail_layout               :201-203
//   _do_peppol_pre_send            :205-212
//   _is_applicable_to_company      :214-219
//   _is_applicable_to_move         :221-250
//   _hook_if_errors                :252-263
//   _get_peppol_attachments_linked_message :361-362
// The wizards, the ORM searches/writes and the HTTP calls are the caller's.

import { PEPPOL_DEFAULT_COUNTRIES } from '@odoo/addon-account-edi-ubl-cii';
import { PEPPOL_INFO_ALWAYS_ON_COUNTRIES, PEPPOL_LIST } from './selections';

/** _is_applicable_to_company (account_move_send.py:214-219). */
export function isPeppolApplicableToCompany(input: {
  readonly countryCode?: string | null;
  readonly proxyState?: string | null;
  readonly peppolCountries?: readonly string[];
}): boolean {
  const peppolCountries = input.peppolCountries ?? PEPPOL_LIST;
  return Boolean(
    input.countryCode &&
    peppolCountries.includes(input.countryCode) &&
    !['not_registered', 'in_verification', 'rejected'].includes(input.proxyState ?? ''),
  );
}

/**
 * _get_default_sending_methods (account_move_send.py:18-29): Peppol is added
 * by default when applicable and a commercial-partner country is a default
 * Peppol country.
 */
export function getDefaultSendingMethods(input: {
  readonly defaults: readonly string[];
  readonly isApplicable: boolean;
  readonly partnerCountryCodes: readonly (string | null | undefined)[];
  readonly peppolDefaultCountries?: readonly string[];
}): string[] {
  const defaults = [...input.defaults];
  const defaultCountries = input.peppolDefaultCountries ?? PEPPOL_DEFAULT_COUNTRIES;
  if (
    input.isApplicable &&
    input.partnerCountryCodes.some((code) => code && defaultCountries.includes(code)) &&
    !defaults.includes('peppol')
  ) {
    defaults.push('peppol');
  }
  return defaults;
}

/**
 * _is_applicable_to_move (account_move_send.py:221-250) decision: partner
 * country, company state, valid partner verification, non-rejected company,
 * and an available UBL XML (or an existing one not yet sent).
 */
export function isPeppolApplicableToMove(input: {
  readonly partnerCountryCode?: string | null;
  readonly companyApplicable: boolean;
  readonly partnerVerificationState?: string | null;
  readonly companyProxyState?: string | null;
  readonly hasUblFormat: boolean;
  readonly hasExistingXml: boolean;
  readonly peppolIsSent: boolean;
  readonly peppolCountries?: readonly string[];
}): boolean {
  const peppolCountries = input.peppolCountries ?? PEPPOL_LIST;
  return Boolean(
    input.partnerCountryCode &&
    peppolCountries.includes(input.partnerCountryCode) &&
    input.companyApplicable &&
    input.partnerVerificationState === 'valid' &&
    input.companyProxyState !== 'rejected' &&
    (input.hasUblFormat || (input.hasExistingXml && !input.peppolIsSent)),
  );
}

/** _get_default_invoice_edi_format (account_move_send.py:194-199). */
export function getDefaultInvoiceEdiFormat(input: {
  readonly sendingMethods: readonly string[];
  readonly partnerPeppolEdiFormat: string;
  readonly superFormat: string;
}): string {
  return input.sendingMethods.includes('peppol') ? input.partnerPeppolEdiFormat : input.superFormat;
}

/** _get_mail_layout (account_move_send.py:201-203). */
export const PEPPOL_MAIL_LAYOUT =
  'account_peppol.mail_notification_layout_with_responsible_signature_and_peppol';

/** _get_peppol_attachments_linked_message (account_move_send.py:361-362). */
export const PEPPOL_ATTACHMENTS_LINKED_MESSAGE =
  'The invoice has been sent to the Peppol Access Point. The following attachments were sent with the XML:';

/** The 64 MB Peppol limit of _get_peppol_document_params (account_move_send.py:184). */
export const PEPPOL_DOCUMENT_SIZE_LIMIT = 64_000_000;

export type PeppolDocumentSource = 'generated' | 'existing' | 'error';

/**
 * The XML source branch of _get_peppol_document_params
 * (account_move_send.py:161-176): the generated attachment, else the existing
 * UBL attachment when not sent, else an error.
 */
export function getPeppolDocumentSource(input: {
  readonly hasGeneratedXml: boolean;
  readonly hasExistingXml: boolean;
  readonly peppolIsSent: boolean;
}): PeppolDocumentSource {
  if (input.hasGeneratedXml) {
    return 'generated';
  }
  if (input.hasExistingXml && !input.peppolIsSent) {
    return 'existing';
  }
  return 'error';
}

/**
 * The error messages of _get_peppol_document_params
 * (account_move_send.py:177-191): a missing document reports the format, a
 * too-large file reports its name and the network.
 */
export function getPeppolDocumentError(input: {
  readonly source: PeppolDocumentSource;
  readonly size?: number;
  readonly invoiceName?: string;
  readonly networkName?: string;
  readonly formatDescription?: string;
}): string | null {
  if (input.source === 'error') {
    return `Errors occurred while creating the EDI document (format: ${input.formatDescription ?? ''}):`;
  }
  if (input.size !== undefined && input.size > PEPPOL_DOCUMENT_SIZE_LIMIT) {
    return `Invoice ${input.invoiceName ?? ''} exceeds the size limit of 64 MB to be sent via ${input.networkName ?? 'Peppol'}.`;
  }
  return null;
}

/** _do_peppol_pre_send (account_move_send.py:205-212). */
export function getPeppolPreSendPlan(input: {
  readonly companyCount: number;
  readonly companyCanSend: boolean;
  readonly moves: readonly { readonly id: number; readonly state?: string | false | null }[];
}): { readonly openRegistration: boolean; readonly toQueue: number[] } {
  if (input.companyCount === 1 && !input.companyCanSend) {
    return { openRegistration: true, toQueue: [] };
  }
  return {
    openRegistration: false,
    toQueue: input.moves
      .filter((move) => move.state === 'ready' || !move.state)
      .map((move) => move.id),
  };
}

/** _hook_if_errors (account_move_send.py:252-263): the moves with a blocking error. */
export function getMovesFailedFileGeneration(
  movesData: readonly {
    readonly id: number;
    readonly sendingMethods: readonly string[];
    readonly blockingError?: unknown;
  }[],
): number[] {
  return movesData
    .filter((data) => data.sendingMethods.includes('peppol') && data.blockingError)
    .map((data) => data.id);
}

/** _get_alerts (account_move_send.py:88-150), the partner warning decision. */
export function shouldShowPeppolPartnerWarning(
  invalidPartnerCount: number,
  hasConfigurePartnerAlert: boolean,
): boolean {
  return invalidPartnerCount > 0 && !hasConfigurePartnerAlert;
}

/** _get_alerts (account_move_send.py:118-127), the what-is-Peppol alert decision. */
export function shouldShowWhatIsPeppolAlert(input: {
  readonly alwaysOnCompanyCount: number;
  readonly anyMoveNotSent: boolean;
  readonly invalidOrUnverifiedPartnerCount: number;
}): boolean {
  return (
    input.alwaysOnCompanyCount > 0 &&
    input.anyMoveNotSent &&
    input.invalidOrUnverifiedPartnerCount === 0
  );
}

/** _get_alerts (account_move_send.py:130-141), the partner-wants-Peppol alert decision. */
export function shouldShowPartnerWantPeppolAlert(input: {
  readonly validPartnerCountries: readonly (string | null | undefined)[];
  readonly anyMoveNotSent: boolean;
  readonly partnerCount: number;
  readonly peppolDefaultCountries?: readonly string[];
}): boolean {
  const defaultCountries = input.peppolDefaultCountries ?? PEPPOL_DEFAULT_COUNTRIES;
  return Boolean(
    input.anyMoveNotSent &&
    input.validPartnerCountries.some((code) => code && defaultCountries.includes(code)) &&
    input.partnerCount === 1,
  );
}

/** _get_alerts (account_move_send.py:142-149), the French PDP alert decision. */
export function shouldShowPdpAlert(input: {
  readonly disablePdpWarning: boolean;
  readonly frenchCompaniesWithoutPdp: number;
}): boolean {
  return !input.disablePdpWarning && input.frenchCompaniesWithoutPdp > 0;
}

/** The country set of _get_alerts (account_move_send.py:110,127). */
export function isPeppolInfoAlwaysOnCountry(countryCode: string | null | undefined): boolean {
  return Boolean(countryCode && PEPPOL_INFO_ALWAYS_ON_COUNTRIES.includes(countryCode));
}

/** _get_peppol_what_is_peppol_message (account_move_send.py:75-78). */
export function getPeppolWhatIsPeppolMessage(isFrenchCompany: boolean): string {
  return isFrenchCompany
    ? 'To use the Approved Platform for French E-Invoicing, install the module'
    : 'You can send this invoice electronically via Peppol.';
}

/** _get_peppol_partner_want_peppol_message (account_move_send.py:80-83). */
export function getPeppolPartnerWantPeppolMessage(
  partnerDisplayName: string,
  isFrenchCompany: boolean,
): string {
  return isFrenchCompany
    ? 'To use the Approved Platform for French E-Invoicing, install the module'
    : `${partnerDisplayName} has requested electronic invoices reception on Peppol.`;
}

/** _get_peppol_what_is_pdp_message (account_move_send.py:85-86). */
export function getPeppolWhatIsPdpMessage(): string {
  return 'To use the Approved Platform for French E-Invoicing, install the module';
}

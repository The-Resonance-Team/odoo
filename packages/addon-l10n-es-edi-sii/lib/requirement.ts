/**
 * SII applicability and send/cancel decisions.
 *
 * Ports `_compute_l10n_es_edi_is_required` (l10n_es_edi_sii/models/account_move.py:73-100),
 * `_need_cancel_request` (:157-170), `_compute_show_reset_to_draft_button` (:172-179),
 * `_is_draft_disabled` (:181-186), `button_request_cancel` (:188-195) and the
 * `es_edi_sii` applicability of `account.move.send` (models/account_move_send.py:10-19).
 */
import type { SiiMoveState, SiiTaxAgency, SiiTaxType } from './types';

/**
 * `account.europe_vat` country codes (account/data/res_country_group.xml:4-20):
 * the 27 EU members plus Monaco.
 */
export const EU_VAT_COUNTRY_CODES: readonly string[] = [
  'AT',
  'BE',
  'BG',
  'HR',
  'CY',
  'CZ',
  'DK',
  'EE',
  'FI',
  'FR',
  'DE',
  'GR',
  'HU',
  'IE',
  'IT',
  'LV',
  'LT',
  'LU',
  'MT',
  'NL',
  'PL',
  'PT',
  'RO',
  'SK',
  'SI',
  'ES',
  'SE',
  'MC',
];

/** `exclude_state_ids` of `account.europe_vat`: Canary/Ceuta/Melilla and the Caribbean Netherlands. */
export const EU_VAT_EXCLUDE_STATE_CODES: readonly string[] = [
  'CE',
  'ML',
  'TF',
  'GC',
  'BQ1',
  'BQ2',
  'BQ3',
];

export interface SiiRequirementInput {
  readonly isInvoice: boolean;
  /** `move.country_code`: the company's fiscal country. */
  readonly companyCountryCode?: string | null;
  readonly taxAgency?: SiiTaxAgency | null;
  readonly partnerCountryCode?: string | null;
  readonly partnerStateCode?: string | null;
  readonly isPurchaseDocument: boolean;
  /** `invoice_line_ids.tax_ids.l10n_es_type`, in line order. */
  readonly taxTypes: readonly (SiiTaxType | null | undefined)[];
  readonly euVatCountryCodes?: readonly string[];
  readonly euVatExcludeStateCodes?: readonly string[];
}

/**
 * `l10n_es_edi_is_required`: a Spanish invoice of a company with a SII tax
 * agency. Purchase documents from outside the EU VAT area only need SII when
 * they carry a Spanish tax (this is the DUA/import case).
 */
export function isEdiRequired(input: SiiRequirementInput): boolean {
  if (!input.isInvoice || input.companyCountryCode !== 'ES' || !input.taxAgency) return false;

  const euCountries = input.euVatCountryCodes ?? EU_VAT_COUNTRY_CODES;
  const excludedStates = input.euVatExcludeStateCodes ?? EU_VAT_EXCLUDE_STATE_CODES;
  const partnerInEu =
    (!input.partnerCountryCode || euCountries.includes(input.partnerCountryCode)) &&
    !excludedStates.includes(input.partnerStateCode ?? '');

  const purchaseRequiresTaxCheck = input.isPurchaseDocument && !partnerInEu;
  return (
    !purchaseRequiresTaxCheck || input.taxTypes.some((type) => Boolean(type) && type !== 'ignore')
  );
}

/** Odoo's `_need_cancel_request` SII extension: also true once sent or to cancel. */
export function needsCancelRequest(isRequired: boolean, state: SiiMoveState | null): boolean {
  return (
    isRequired && state !== null && ['sent', 'accepted_with_errors', 'to_cancel'].includes(state)
  );
}

/** Odoo's `_compute_show_reset_to_draft_button` SII extension. */
export function showResetToDraft(
  isRequired: boolean,
  state: SiiMoveState | null,
  moveState: string,
  baseValue: boolean,
): boolean {
  if (
    isRequired &&
    state !== null &&
    ['sent', 'accepted_with_errors'].includes(state) &&
    moveState !== 'draft'
  ) {
    return true;
  }
  return baseValue;
}

/** Odoo's `_is_draft_disabled` SII extension: a sent document keeps Reset to Draft enabled. */
export function isDraftDisabled(
  isRequired: boolean,
  state: SiiMoveState | null,
  baseValue: boolean,
): boolean {
  if (isRequired && state === 'sent') return false;
  return baseValue;
}

/** `button_request_cancel` sends an SII cancellation for these states. */
export function requestCancelSendsSii(isRequired: boolean, state: SiiMoveState | null): boolean {
  return (
    isRequired && state !== null && ['sent', 'accepted_with_errors', 'to_cancel'].includes(state)
  );
}

/** `_l10n_es_sii_has_registration_csv`: a document already carries a CSV. */
export function hasRegistrationCsv(documents: readonly { csv?: string | null }[]): boolean {
  return documents.some((document) => Boolean(document.csv));
}

/**
 * `account.move.send` extra EDI applicability (models/account_move_send.py:10-19):
 * `sii` for a required move not yet sent, `siiResend` once it is sent.
 */
export function siiExtraEdiApplicability(
  isRequired: boolean,
  state: SiiMoveState | null,
): { sii: boolean; siiResend: boolean } {
  const settled = state !== null && ['sent', 'accepted_with_errors'].includes(state);
  return { sii: isRequired && !settled, siiResend: isRequired && settled };
}

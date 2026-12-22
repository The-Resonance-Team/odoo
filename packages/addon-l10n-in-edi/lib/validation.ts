// Pure port of the e-invoice validation and state decisions.
// Sources: odoo-old/addons/l10n_in_edi/models/account_move.py:71-79,
// 154-190, 774-787, odoo-old/addons/l10n_in_edi/models/account_move_send.py:8-13,
// odoo-old/addons/l10n_in_edi/models/account_move_line.py:12-58,
// odoo-old/addons/l10n_in_edi/models/res_company.py:82-100 and
// odoo-old/addons/l10n_in_edi/models/res_partner.py:36-58
// (Odoo 20 @ 67611077d3ee).
import { isSaleDocument } from './document';
import { checkLineValidation, type EdiValidationLine, type LineValidationAlert } from './lines';

/** `l10n_in_gstr_section` values that make a sale document e-invoice eligible. */
export const EINVOICE_ELIGIBLE_SECTIONS: readonly string[] = [
  'sale_b2b_rcm',
  'sale_b2b_regular',
  'sale_exp_wp',
  'sale_exp_wop',
  'sale_sez_wp',
  'sale_sez_wop',
  'sale_deemed_export',
  'sale_cdnr_rcm',
  'sale_cdnr_regular',
  'sale_cdnr_deemed_export',
  'sale_cdnr_sez_wp',
  'sale_cdnr_sez_wop',
  'sale_cdnur_exp_wp',
  'sale_cdnur_exp_wop',
];

/**
 * `_compute_l10n_in_edi_content` (account_move.py:71-79) without the Binary
 * field: the content is generated for an Indian sale move of a sale journal
 * when the company enabled Indian e-invoicing.
 */
export function isContentComputed(input: {
  readonly countryCode: string | null;
  readonly companyFeature: boolean;
  readonly moveType: string;
  readonly journalType: string;
}): boolean {
  return (
    input.countryCode === 'IN' &&
    input.companyFeature &&
    isSaleDocument({ moveType: input.moveType, includeReceipts: true }) &&
    input.journalType === 'sale'
  );
}

/**
 * `_l10n_in_check_einvoice_eligible` (account_move.py:174-189): the company
 * feature, a sale journal and at least one product line in an eligible GSTR
 * section.
 */
export function isEinvoiceEligible(input: {
  readonly companyFeature: boolean;
  readonly journalType: string;
  readonly lines: readonly { readonly displayType: string; readonly gstrSection: string | null }[];
}): boolean {
  return (
    input.companyFeature &&
    input.journalType === 'sale' &&
    input.lines.some(
      (line) =>
        line.displayType === 'product' &&
        line.gstrSection !== null &&
        EINVOICE_ELIGIBLE_SECTIONS.includes(line.gstrSection),
    )
  );
}

/** `account.move.send._is_in_edi_applicable` (account_move_send.py:8-13). */
export function isInEdiApplicable(input: {
  readonly eligible: boolean;
  readonly state: string;
  readonly ediStatus: string | null;
}): boolean {
  return input.eligible && input.state === 'posted' && input.ediStatus !== 'sent';
}

/**
 * `_l10n_in_edi_need_cancel_request` (account_move.py:160-167): an Indian sale
 * document whose e-invoice was sent, unless the force-cancel context is set.
 */
export function needCancelRequest(input: {
  readonly countryCode: string | null;
  readonly forceCancel: boolean;
  readonly isSaleDocument: boolean;
  readonly ediStatus: string | null;
}): boolean {
  return (
    input.countryCode === 'IN' &&
    !input.forceCancel &&
    input.isSaleDocument &&
    input.ediStatus === 'sent'
  );
}

/**
 * The `button_request_cancel` branch decision (account_move.py:119-139):
 * a needed cancel request goes straight to the API when reason and remarks
 * are set, otherwise it opens the wizard; a sent invoice without a needed
 * request is force-cancelled; everything else delegates to `super()`.
 */
export function cancelRequestPlan(input: {
  readonly needCancelRequest: boolean;
  readonly ediStatus: string | null;
  readonly hasReason: boolean;
  readonly hasRemarks: boolean;
}): 'cancel' | 'wizard' | 'force_cancel' | 'delegate' {
  if (input.needCancelRequest) {
    return input.hasReason && input.hasRemarks ? 'cancel' : 'wizard';
  }
  if (input.ediStatus === 'sent') return 'force_cancel';
  return 'delegate';
}

/** `_post` (account_move.py:154-158): eligible moves become 'to_send'; null means unchanged. */
export function statusAfterPost(eligible: boolean): 'to_send' | null {
  return eligible ? 'to_send' : null;
}

/**
 * `button_draft` (account_move.py:144-152): 'to_send' resets to unset so a
 * sent or cancelled status is never reset, and the error is always cleared.
 */
export function statusAfterDraft(input: {
  readonly status: string | null;
  readonly hasError: boolean;
}): { readonly status: string | null; readonly error: null } {
  return {
    status: input.status === 'to_send' ? null : input.status,
    error: null,
  };
}

/** A record whose Odoo address fields are read by the completeness checks. */
export interface AddressCheckInput {
  /** `name`, used in the action text */
  readonly name: string;
  readonly street: string | null;
  readonly zip: string | null;
  readonly city: string | null;
  /** `state_id` as an id; null when unset */
  readonly stateId: number | null;
  /** `country_id` as an id; null when unset */
  readonly countryId: number | null;
}

export interface EinvoiceAlert {
  readonly level?: 'danger' | 'warning';
  readonly message: string;
  readonly actionText: string;
}

const COMPANY_ADDRESS_MESSAGE =
  'Companies should have a complete address, verify their Street, City, State, Country and Zip code.';
const PARTNER_ADDRESS_MESSAGE =
  'Partners should have a complete address, verify their Street, City, State, Country and Zip code.';

function hasIncompleteAddress(record: AddressCheckInput): boolean {
  return (
    !record.street ||
    !record.zip ||
    !record.city ||
    record.stateId === null ||
    record.countryId === null
  );
}

/**
 * `_l10n_in_check_einvoice_validation` (account_move.py:774-787) with the
 * company (res_company.py:82-100) and partner (res_partner.py:36-58) checks:
 * one alert per failing group, keyed like Odoo. Odoo attaches an action on the
 * invalid recordset; the port keeps the message, level and the action text
 * (which depends only on the count and name).
 */
export function collectEinvoiceAlerts(input: {
  readonly companies: readonly AddressCheckInput[];
  readonly partners: readonly AddressCheckInput[];
  readonly lines: readonly EdiValidationLine[];
  readonly invoiceNames: readonly (string | null)[];
}): Record<string, EinvoiceAlert> {
  const alerts: Record<string, EinvoiceAlert> = {};
  const invalidCompanies = input.companies.filter(hasIncompleteAddress);
  if (invalidCompanies.length) {
    alerts.l10n_in_edi_company_address_missing = {
      message: COMPANY_ADDRESS_MESSAGE,
      actionText:
        invalidCompanies.length > 1 ? 'View Companies' : `View ${invalidCompanies[0].name}`,
    };
  }
  const invalidPartners = input.partners.filter(hasIncompleteAddress);
  if (invalidPartners.length) {
    alerts.l10n_in_edi_partner_address_missing = {
      message: PARTNER_ADDRESS_MESSAGE,
      actionText: invalidPartners.length > 1 ? 'View Partners' : `View ${invalidPartners[0].name}`,
    };
  }
  for (const alert of checkLineValidation(input.lines)) {
    alerts[`l10n_in_edi_${alert.code}`] = {
      level: alert.level,
      message: alert.message,
      actionText: 'View Invoice Line(s)',
    };
  }
  const invalidNames = input.invoiceNames.filter((name) => !/^.{1,16}$/.test(name ?? ''));
  if (invalidNames.length) {
    alerts.l10n_in_edi_invalid_invoice_number = {
      message: 'Invoice number should not be more than 16 characters',
      actionText: 'View Invoices',
    };
  }
  return alerts;
}

export type { EdiValidationLine, LineValidationAlert };

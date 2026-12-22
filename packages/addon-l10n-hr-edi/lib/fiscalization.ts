// Pure ports of the Croatian fiscalization and business-process values of
// Odoo 20.
// Source: odoo-old/addons/l10n_hr_edi/models/account_move.py
//   _compute_l10n_hr_process_type              :122-128
//   _check_l10n_hr_process_type                :104-112
//   _get_l10n_hr_fiscalization_number          :130-140
//   _get_l10n_hr_fiscal_user_id_domain         :142-146
//   _compute_show_reset_to_draft_button        :114-120
//   _get_invoice_reference_odoo_invoice        :167-181
// and odoo-old/addons/l10n_hr_edi/models/account_move_send.py:77-86
// (addendum values prepared before sending).
//
// Odoo methods read ORM records; here the same values are plain inputs. A
// returned null is Odoo's False.

import type { MoveType } from '@odoo/addon-account';

/** The l10n_hr_process_type selection keys (account_move.py:33-47). */
export type HrProcessType =
  | 'P1'
  | 'P2'
  | 'P3'
  | 'P4'
  | 'P5'
  | 'P6'
  | 'P7'
  | 'P8'
  | 'P9'
  | 'P10'
  | 'P11'
  | 'P12'
  | 'P99';

export const HR_PROCESS_TYPES: readonly HrProcessType[] = [
  'P1',
  'P2',
  'P3',
  'P4',
  'P5',
  'P6',
  'P7',
  'P8',
  'P9',
  'P10',
  'P11',
  'P12',
  'P99',
];

// account_move.py:136: Python re.match, so the pattern is anchored at the
// start but not at the end.
const FISCALIZATION_NAME_REGEX =
  /^.*?(?<seq>\d+)\/(?<premisesLabel>[a-zA-Z0-9]+)\/(?<deviceLabel>\d+)/;

/**
 * _get_l10n_hr_fiscalization_number (account_move.py:130-140): extract the
 * fiscal numbering triple from the document name, dropping the leading zeros
 * of the sequence number (Python int). Returns null where Odoo returns False.
 */
export function getHrFiscalizationNumber(name: string): string | null {
  const match = FISCALIZATION_NAME_REGEX.exec(name);
  if (!match?.groups) {
    return null;
  }
  const { seq, premisesLabel, deviceLabel } = match.groups;
  return `${Number.parseInt(seq ?? '0', 10)}/${premisesLabel}/${deviceLabel}`;
}

export interface HrInvoiceReferenceInput {
  /** account.move.name. */
  readonly name: string;
  /** account.move.company_id.country_code. */
  readonly companyCountryCode?: string | null;
  /** account.move.partner_id.country_code. */
  readonly partnerCountryCode?: string | null;
}

/**
 * _get_invoice_reference_odoo_invoice (account_move.py:167-181): for a
 * domestic Croatian flow, the payment reference is "HR00 " followed by the
 * fiscalization triple with every non-digit removed. Returns undefined when
 * the base account implementation owns the reference (Odoo calls super()).
 *
 * Odoo applies re.sub to the result of the fiscalization extraction, which is
 * False when the name does not match and would raise TypeError. That crash is
 * not modelled: a missing match contributes no digits.
 */
export function hrInvoiceReference(input: HrInvoiceReferenceInput): string | undefined {
  if (input.companyCountryCode !== 'HR' || input.partnerCountryCode !== 'HR') {
    return undefined;
  }
  const fiscalizationNumber = getHrFiscalizationNumber(input.name) ?? '';
  return `HR00 ${fiscalizationNumber.replace(/\D/g, '')}`;
}

/**
 * _compute_l10n_hr_process_type (account_move.py:122-128): an unset process
 * type defaults to P9 on credit notes and P1 on customer invoices; every
 * other move keeps its value (null when still unset).
 */
export function computeHrProcessType(moveType: MoveType, current?: string | null): string | null {
  if (current) {
    return current;
  }
  if (moveType === 'out_refund') {
    return 'P9';
  }
  if (moveType === 'out_invoice') {
    return 'P1';
  }
  return null;
}

export interface HrProcessTypeCheckInput {
  /** account.move.country_code (the company's country). */
  readonly countryCode?: string | null;
  readonly moveType: MoveType;
  readonly processType?: string | null;
}

/**
 * _check_l10n_hr_process_type (account_move.py:104-112): P9 is only valid on
 * credit notes, and Croatian credit notes must use P9 or P10. Returns the
 * Odoo ValidationError message, or null when the record passes. The ORM
 * constraint trigger is the caller's.
 */
export function checkHrProcessType(input: HrProcessTypeCheckInput): string | null {
  if (input.countryCode !== 'HR') {
    return null;
  }
  if (input.moveType !== 'out_refund' && input.processType === 'P9') {
    return 'Business Process Type P9 can only be used with credit notes.';
  }
  if (input.moveType === 'out_refund' && !['P9', 'P10'].includes(input.processType ?? '')) {
    return 'Credit notes must use Business Process Type P9 or P10.';
  }
  return null;
}

/**
 * _compute_show_reset_to_draft_button (account_move.py:114-120): once the
 * invoice has a fiscalization status, Odoo forces the reset button off;
 * otherwise the base computed value stays.
 */
export function computeHrShowResetToDraftButton(
  baseValue: boolean,
  fiscalizationStatus?: string | null,
): boolean {
  return fiscalizationStatus ? false : baseValue;
}

/** A plain Odoo domain: a list of (field, operator, value) leaves. */
export type HrDomain = readonly (readonly [string, string, unknown])[];

/**
 * _get_l10n_hr_fiscal_user_id_domain (account_move.py:142-146): the fiscal user
 * must be an internal user's partner.
 */
export function hrFiscalUserDomain(internalUserPartnerIds: readonly number[]): HrDomain {
  return [['user_ids', 'in', [...internalUserPartnerIds]]];
}

export interface HrSendAddendumInput {
  /** account.move.name, used by the sequence extraction. */
  readonly name: string;
  /** fields.Datetime.now(Europe/Zagreb) serialized as Odoo's datetime string. */
  readonly sendingTime: string;
}

export interface HrSendAddendumValues {
  readonly fiscalization_number: string | null;
  readonly invoice_sending_time: string;
}

/**
 * _generate_and_send_invoices (account_move_send.py:77-86): before sending a
 * Croatian sales document, the addendum stores the fiscalization number
 * extracted from the move name and the sending time. The Europe/Zagreb clock
 * is the caller's because it is not a pure value.
 */
export function hrSendAddendumValues(input: HrSendAddendumInput): HrSendAddendumValues {
  return {
    fiscalization_number: getHrFiscalizationNumber(input.name),
    invoice_sending_time: input.sendingTime,
  };
}

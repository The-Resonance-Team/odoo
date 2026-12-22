// IRN E-waybill response values.
//
// Source: odoo-old/addons/l10n_in_ewaybill_irn/models/l10n_in_ewaybill.py
// `_generate_ewaybill_by_irn` (Odoo 20 @ 67611077d3ee), with the date,
// zero-distance and warning helpers it calls from
// odoo-old/addons/l10n_in_ewaybill/models/l10n_in_ewaybill.py:448-467 and
// :570-586. Attachments, logging, locking and commits stay in the caller.

import type { EwaybillResponseJson, EwaybillWarning } from './errors';

/** The `data` object of a generate_ewaybill_by_irn response. */
export interface IrnEwaybillResponseData {
  /** `EwbNo`; Odoo writes it as the record name. */
  EwbNo?: string | null;
  /** `EwbDt`: Odoo indexes it directly, so a missing value is a KeyError there. */
  EwbDt?: string | null;
  /** `EwbValidTill`. */
  EwbValidTill?: string | null;
  /** Government alert text, used for the zero-distance correction. */
  alert?: string | null;
}

/** The values `_write_successfully_response` writes after E-waybill generation. */
export interface IrnEwaybillSuccessValues {
  name: string | null;
  state: 'generated';
  isSentThroughIrn: true;
  ewaybillDate: Date | null;
  ewaybillExpiryDate: Date | null;
  distance?: number;
}

function utcDate(year: number, month: number, day: number): Date | null {
  const date = new Date(Date.UTC(year, month, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month || date.getUTCDate() !== day) {
    return null;
  }
  return date;
}

/**
 * `_convert_str_datetime_to_date` (l10n_in_ewaybill.py:570-586): the first ten
 * characters parsed as `%d/%m/%Y` or `%Y-%m-%d`, returned as a UTC midnight
 * Date (Odoo's Date field truncates the datetime). Empty and unparseable
 * values return null, Odoo's False. An out-of-range calendar date is a
 * ValueError in Odoo and null here (recorded as a gap).
 */
export function convertStrDatetimeToDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const head = value.slice(0, 10);
  const dmy = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(head);
  if (dmy) return utcDate(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
  const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(head);
  if (ymd) return utcDate(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]));
  return null;
}

/**
 * `_l10n_in_ewaybill_handle_zero_distance_alert_if_present`
 * (l10n_in_ewaybill.py:448-456): when the E-waybill distance is 0 and the
 * government alert states the pincode distance, correct it to that positive
 * number; otherwise return an empty object.
 */
export function zeroDistanceAlert(
  distance: number,
  responseData: { alert?: string | null },
): { distance?: number } {
  if (distance === 0 && responseData.alert) {
    const match = /Distance between these two pincodes is (\d+)/.exec(responseData.alert);
    if (match) {
      const corrected = Number(match[1]);
      if (corrected > 0) return { distance: corrected };
    }
  }
  return {};
}

/**
 * The success values of `_generate_ewaybill_by_irn`
 * (l10n_in_ewaybill.py:88-99): the EwbNo name, the generated state, the IRN
 * flag, the EwbDt/EwbValidTill dates and the zero-distance correction.
 */
export function irnEwaybillResponseValues(
  responseData: IrnEwaybillResponseData,
  distance: number,
): IrnEwaybillSuccessValues {
  return {
    name: responseData.EwbNo ?? null,
    state: 'generated',
    isSentThroughIrn: true,
    ewaybillDate: convertStrDatetimeToDate(responseData.EwbDt),
    ewaybillExpiryDate: convertStrDatetimeToDate(responseData.EwbValidTill),
    ...zeroDistanceAlert(distance, responseData),
  };
}

/** Chatter messages versus error messages carried by `odoo_warning`. */
export interface OdooWarningSplit {
  /** Warnings whose messagePost flag is set (posted in the chatter). */
  messagePost: string[];
  /** Warnings written as the blocking error message. */
  errors: string[];
}

/**
 * `_handle_internal_warning_if_present` (l10n_in_ewaybill.py:458-467): split
 * `odoo_warning` into posted messages and error messages. Odoo pops the key
 * from the response and posts its messages; the split is returned and the
 * response is left untouched.
 */
export function splitOdooWarnings(response: EwaybillResponseJson): OdooWarningSplit {
  const split: OdooWarningSplit = { messagePost: [], errors: [] };
  for (const warning of (response.odoo_warning ?? []) as EwaybillWarning[]) {
    if (warning.messagePost) split.messagePost.push(warning.message);
    else split.errors.push(warning.message);
  }
  return split;
}

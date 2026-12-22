// Pure port of the remaining l10n_in_ewaybill decisions.
// Sources: odoo-old/addons/l10n_in_ewaybill/models/l10n_in_ewaybill.py:263-278,
// 311-317,448-455,506-513,743-764 and
// odoo-old/addons/l10n_in/models/account_invoice.py:14-19
// (Odoo 20 @ 67611077d3ee).
import { convertStrDatetimeToDate } from './dates';

/** `EDI_CANCEL_REASON` (l10n_in/models/account_invoice.py:14-19). */
export const CANCEL_REASON_LABELS: Readonly<Record<string, string>> = {
  '1': 'Duplicate',
  '2': 'Data Entry Mistake',
  '3': 'Order Cancelled',
  '4': 'Others',
};

/**
 * `_get_cancellation_request_vals` (l10n_in_ewaybill.py:506-513): the
 * government cancellation payload; remarks are only included when set.
 */
export function getCancellationRequestVals(input: {
  readonly name: string;
  readonly cancelReason: string;
  readonly cancelRemarks: string | null;
}): Record<string, unknown> {
  const values: Record<string, unknown> = {
    ewbNo: Number.parseInt(input.name, 10),
    cancelRsnCode: Number.parseInt(input.cancelReason, 10),
  };
  if (input.cancelRemarks) values.cancelRmrk = input.cancelRemarks;
  return values;
}

export interface ZeroDistanceAlertResult {
  readonly distance?: number;
}

/**
 * `_l10n_in_ewaybill_handle_zero_distance_alert_if_present`
 * (l10n_in_ewaybill.py:448-455): with a zero distance, pull
 * 'Distance between these two pincodes is N' out of the government alert.
 */
export function handleZeroDistanceAlertIfPresent(
  distance: number,
  responseData: { readonly alert?: string | null } | null | undefined,
): ZeroDistanceAlertResult {
  if (distance !== 0 || !responseData?.alert) return {};
  const match = /Distance between these two pincodes is (\d+)/.exec(responseData.alert);
  if (!match) return {};
  const parsed = Number.parseInt(match[1], 10);
  return parsed > 0 ? { distance: parsed } : {};
}

/**
 * `_get_default_help_message` (l10n_in_ewaybill.py:311-317). The translation
 * wrapper is not ported: the English source string is returned.
 */
export function getDefaultHelpMessage(status: string): string {
  return (
    `Somehow this E-waybill has been ${status} in the government portal before. ` +
    'You can verify by checking the details into the government ' +
    '(https://ewaybillgst.gov.in/Others/EBPrintnew.aspx)'
  );
}

/**
 * `_compute_display_name` (l10n_in_ewaybill.py:263-266): 'Pending' until the
 * government number is set.
 */
export function displayName(state: string, name: string | null): string | null {
  return state === 'pending' ? 'Pending' : name;
}

/**
 * `action_export_content_json` (l10n_in_ewaybill.py:273-278): the download
 * action for the computed content field.
 */
export function exportContentAction(id: number): { readonly type: string; readonly url: string } {
  return {
    type: 'ir.actions.act_url',
    url: `/web/content/l10n.in.ewaybill/${id}/content`,
  };
}

/**
 * `_compute_vehicle_type` (l10n_in_ewaybill.py:268-271): a ship (mode '4')
 * is Over Dimensional Cargo. Odoo only assigns for pending e-waybills, so any
 * other case keeps the current value.
 */
export function computeVehicleType(
  state: string,
  mode: string | null,
  vehicleType: string | null,
): string | null {
  return state === 'pending' && mode === '4' ? 'O' : vehicleType;
}

export interface EwaybillAttachmentData {
  readonly name: string;
  readonly ewaybillDate: string | null;
  readonly ewaybillExpiryDate: string | null;
}

function attachmentString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

/**
 * `_set_data_from_attachment` (l10n_in_ewaybill.py:743-764): read the
 * government number and dates from an old EDI attachment's parsed JSON.
 * Content without a number yields null; invalid dates throw like Odoo's
 * date parser.
 */
export function extractAttachmentData(content: unknown): EwaybillAttachmentData | null {
  if (typeof content !== 'object' || content === null || Array.isArray(content)) return null;
  const json = content as Record<string, unknown>;
  const name = json.ewayBillNo || json.EwbNo;
  if (!name) return null;
  const date = attachmentString(json.ewayBillDate) || attachmentString(json.EwbDt);
  const expiry = attachmentString(json.validUpto) || attachmentString(json.EwbValidTill);
  return {
    name: String(name),
    ewaybillDate: convertStrDatetimeToDate(date),
    ewaybillExpiryDate: convertStrDatetimeToDate(expiry),
  };
}

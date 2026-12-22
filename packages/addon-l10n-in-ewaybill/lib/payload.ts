// Pure port of the e-waybill JSON payload builders.
// Sources: odoo-old/addons/l10n_in_ewaybill/models/l10n_in_ewaybill.py:621-700,
// 736-741 (Odoo 20 @ 67611077d3ee).
import { documentDateString, transportDocDateString } from './dates';
import { getPartnerStateCode } from './partners';
import { truncateCodePoints } from './text';
import { prepareEwaybillTaxDetailsJsonPayload, type EwaybillTaxPayloadInput } from './tax-details';
import type { EwaybillPartner, EwaybillType } from './types';

/**
 * The nested `get_transaction_type` of `_prepare_ewaybill_base_json_payload`
 * (l10n_in_ewaybill.py:623-637): 1 regular, 2 Bill To - Ship To,
 * 3 Bill From - Dispatch From, 4 both. Partners compare by record id, like
 * Odoo recordsets.
 */
export function getTransactionType(
  sellerDetails: EwaybillPartner,
  dispatchDetails: EwaybillPartner,
  buyerDetails: EwaybillPartner,
  shipToDetails: EwaybillPartner,
): number {
  if (sellerDetails.id !== dispatchDetails.id && buyerDetails.id !== shipToDetails.id) return 4;
  if (sellerDetails.id !== dispatchDetails.id) return 3;
  if (buyerDetails.id !== shipToDetails.id) return 2;
  return 1;
}

/**
 * `p.zip and int(p.zip) if p.country_id.code == "IN" else 999999`
 * (l10n_in_ewaybill.py:674): a non-Indian partner gets the placeholder
 * 999999; an Indian partner's numeric zip is returned as a number ('' when
 * empty). Odoo's int() raises on a non-numeric zip; this throws RangeError.
 */
function pincode(partner: EwaybillPartner): number | string {
  if (partner.countryCode !== 'IN') return 999999;
  if (!partner.zip) return '';
  const zip = partner.zip.trim();
  if (!/^[+-]?\d+$/.test(zip)) throw new RangeError(`invalid Indian pincode: ${partner.zip}`);
  return Number.parseInt(zip, 10);
}

export interface EwaybillBaseInput {
  /** `supply_type` ('I' or 'O') */
  readonly supplyType: 'I' | 'O';
  /** `type_id` */
  readonly type: EwaybillType;
  /** `distance` (Integer, 0 when unset) */
  readonly distance: number;
  /** `document_number` */
  readonly documentNumber: string | null;
  /** `document_date` (Datetime) */
  readonly documentDate: string | Date | null;
  readonly partnerBillFrom: EwaybillPartner;
  readonly partnerBillTo: EwaybillPartner;
  readonly partnerShipFrom: EwaybillPartner;
  readonly partnerShipTo: EwaybillPartner;
  /** `(account_move_id or partner).l10n_in_gst_treatment` */
  readonly gstTreatment: string | null;
}

/**
 * `_prepare_ewaybill_base_json_payload` (l10n_in_ewaybill.py:621-686): the
 * document, bill-from/to and dispatch/ship-to details. Export clears toGstin
 * and Import clears fromGstin to 'URP'; foreign state codes are 99 (97 for
 * the actual ship-to/from state).
 */
export function prepareEwaybillBaseJsonPayload(input: EwaybillBaseInput): Record<string, unknown> {
  const stateCode = (partner: EwaybillPartner, isToState = false) =>
    getPartnerStateCode(partner, { isToState, gstTreatment: input.gstTreatment });
  const payload: Record<string, unknown> = {
    supplyType: input.supplyType,
    subSupplyType: input.type.subTypeCode,
    docType: input.type.code,
    transactionType: getTransactionType(
      input.partnerBillFrom,
      input.partnerShipFrom,
      input.partnerBillTo,
      input.partnerShipTo,
    ),
    transDistance: String(input.distance),
    docNo: input.documentNumber,
    docDate: documentDateString(input.documentDate),
    fromGstin: input.partnerBillFrom.commercialPartnerVat || 'URP',
    toGstin: input.partnerBillTo.commercialPartnerVat || 'URP',
    fromTrdName: input.partnerBillFrom.commercialPartnerName,
    toTrdName: input.partnerBillTo.commercialPartnerName,
    fromStateCode: stateCode(input.partnerBillFrom),
    toStateCode: stateCode(input.partnerBillTo, true),
    fromAddr1: truncateCodePoints(input.partnerShipFrom.street ?? '', 120),
    toAddr1: truncateCodePoints(input.partnerShipTo.street ?? '', 120),
    fromAddr2: truncateCodePoints(input.partnerShipFrom.street2 ?? '', 120),
    toAddr2: truncateCodePoints(input.partnerShipTo.street2 ?? '', 120),
    fromPlace: truncateCodePoints(input.partnerShipFrom.city ?? '', 50),
    toPlace: truncateCodePoints(input.partnerShipTo.city ?? '', 50),
    fromPincode: pincode(input.partnerShipFrom),
    toPincode: pincode(input.partnerShipTo),
    actToStateCode: input.partnerShipTo.countryCode !== 'IN' ? 97 : stateCode(input.partnerShipTo),
    actFromStateCode:
      input.partnerShipFrom.countryCode !== 'IN' ? 97 : stateCode(input.partnerShipFrom),
  };
  if (input.type.subType === 'Export') payload.toGstin = 'URP';
  if (input.type.subType === 'Import') payload.fromGstin = 'URP';
  return payload;
}

export interface EwaybillTransportationInput {
  /** `transporter_id`; null when unset */
  readonly transporter: { readonly vat: string | null; readonly name: string | null } | null;
  /** `mode` */
  readonly mode: string | null;
  /** `transportation_doc_no` */
  readonly transportationDocNo: string | null;
  /** `transportation_doc_date` */
  readonly transportationDocDate: string | Date | null;
  /** `vehicle_no` */
  readonly vehicleNo: string | null;
  /** `vehicle_type` */
  readonly vehicleType: string | null;
}

/**
 * `_prepare_ewaybill_transportation_json_payload`
 * (l10n_in_ewaybill.py:688-700): every non-empty transport value in Odoo's
 * key order.
 */
export function prepareEwaybillTransportationJsonPayload(
  input: EwaybillTransportationInput,
): Record<string, string> {
  const pairs: readonly (readonly [string, string | null])[] = [
    ['transporterId', input.transporter?.vat ?? null],
    ['transporterName', input.transporter?.name ?? null],
    ['transMode', input.mode],
    ['transDocNo', input.transportationDocNo],
    ['transDocDate', transportDocDateString(input.transportationDocDate)],
    ['vehicleNo', input.vehicleNo],
    ['vehicleType', input.vehicleType],
  ];
  const payload: Record<string, string> = {};
  for (const [key, value] of pairs) {
    if (value) payload[key] = value;
  }
  return payload;
}

export interface EwaybillPayloadInput {
  readonly base: EwaybillBaseInput;
  readonly transportation: EwaybillTransportationInput;
  readonly tax: EwaybillTaxPayloadInput;
}

/**
 * `_ewaybill_generate_direct_json` (l10n_in_ewaybill.py:736-741): the three
 * payload sections merged in Odoo order.
 */
export function ewaybillGenerateDirectJson(input: EwaybillPayloadInput): Record<string, unknown> {
  return {
    ...prepareEwaybillBaseJsonPayload(input.base),
    ...prepareEwaybillTransportationJsonPayload(input.transportation),
    ...prepareEwaybillTaxDetailsJsonPayload(input.tax),
  };
}

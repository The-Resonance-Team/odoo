// Pure port of the stock extension of the e-waybill base payload.
// Source: odoo-old/addons/l10n_in_ewaybill_stock/models/l10n_in_ewaybill.py:288-292
// (Odoo 20 @ 67611077d3ee).

export interface StockBasePayloadInput {
  readonly hasPicking: boolean;
  /** `type_id.sub_type_code` */
  readonly subTypeCode: string | null;
  /** `type_description` */
  readonly typeDescription: string | null;
}

/**
 * `_prepare_ewaybill_base_json_payload` (l10n_in_ewaybill_stock/models/l10n_in_ewaybill.py:288-292):
 * a picking e-waybill of sub supply type '8' adds the free-text
 * `subSupplyDesc`; every other payload is unchanged.
 */
export function prepareBaseJsonPayloadForStock<T extends Record<string, unknown>>(
  payload: T,
  input: StockBasePayloadInput,
): T & { readonly subSupplyDesc?: string | null } {
  if (!input.hasPicking || input.subTypeCode !== '8') return payload;
  return { ...payload, subSupplyDesc: input.typeDescription };
}

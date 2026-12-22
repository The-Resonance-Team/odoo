// Pure port of the l10n_es_stock DeCA report grouping.
// Source: odoo-old/addons/l10n_es_stock/report/report_picking_deca.py (pinned
// 67611077d3ee), lines cited per function.
// _get_pickings_data is inherited from report.stock_fleet.report_cmr
// (odoo-old/addons/stock/report/report_picking_cmr.py:48-...) and is not
// reimplemented here; the uom references (:13-14), the QWeb templates and the
// PDF rendering stay out of scope.

import { uniqueById } from './recordset';

/** A stock.picking as the DeCA report values read it. */
export interface DecaReportPicking {
  readonly id: bigint;
  readonly pickingTypeCode: string | null;
  readonly partnerId: bigint | null;
  /**
   * `picking.sale_id` when the `sale_id` field exists and the record is set;
   * null when there is no sale. It is an object because a sale can have no
   * partner, and that null consignee is not the picking partner fallback.
   */
  readonly sale: { readonly partnerId: bigint | null } | null;
}

/** One destination group: the `(partner_id, consignee)` key and its pickings. */
export interface DecaDestinationGroup {
  readonly partnerId: bigint | null;
  readonly consigneeId: bigint | null;
  readonly pickingIds: readonly bigint[];
}

/** The pure part of `_get_report_values`: docs and the destination groups. */
export interface DecaReportPlan {
  readonly docs: readonly bigint[];
  readonly destinations: readonly DecaDestinationGroup[];
}

/**
 * `_get_destination_key` (report_picking_deca.py:16-18): the consignee is the
 * sale partner when a sale is set, otherwise the picking partner.
 */
export function pickingConsigneeId(picking: DecaReportPicking): bigint | null {
  return picking.sale ? picking.sale.partnerId : picking.partnerId;
}

/**
 * `_get_report_values` (report_picking_deca.py:11-24) up to the groups:
 * browse(docids).filtered(outgoing) keeps recordset order, then `grouped`
 * groups on `(partner_id, consignee)` preserving the first-seen order of
 * each key. `kg_uom_id`/`m3_uom_id` (:13-14, :29-30) are env refs and
 * `pickings_data` (:21-24) calls the inherited CMR helper, so neither is
 * modelled: `destinations` is the input of that per-group call.
 */
export function planDecaReport(pickings: readonly DecaReportPicking[]): DecaReportPlan {
  const records = uniqueById(pickings).filter((picking) => picking.pickingTypeCode === 'outgoing');
  const groups = new Map<
    string,
    { partnerId: bigint | null; consigneeId: bigint | null; pickingIds: bigint[] }
  >();
  for (const picking of records) {
    const consigneeId = pickingConsigneeId(picking);
    const key = `${picking.partnerId ?? 'null'}:${consigneeId ?? 'null'}`;
    const group = groups.get(key);
    if (group) {
      group.pickingIds.push(picking.id);
    } else {
      groups.set(key, {
        partnerId: picking.partnerId,
        consigneeId,
        pickingIds: [picking.id],
      });
    }
  }
  return { docs: records.map((picking) => picking.id), destinations: [...groups.values()] };
}

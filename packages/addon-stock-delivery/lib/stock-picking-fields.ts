// Pure ports of the stock_delivery stock.picking field computes, batch and
// sale delivery helpers.
// Source: odoo-old/addons/stock_delivery/models/stock_picking.py (pinned
// 67611077d3ee), lines cited per function.
/** `_should_generate_commercial_invoice` (:257-259): the warehouse and the partner are in different countries. */
export function shouldGenerateCommercialInvoice(
  warehouseCountryId: bigint | null,
  partnerCountryId: bigint | null,
): boolean {
  return warehouseCountryId !== partnerCountryId;
}

/** `_reset_carrier_id` (:268-275): the carrier and its price are cleared on the return picking. */
export function computeCarrierResetValues(): {
  readonly carrier_id: null;
  readonly carrier_price: 0;
} {
  return { carrier_id: null, carrier_price: 0 };
}

/**
 * `_is_auto_batchable` (:277-285): with a maximum batch weight, a picking
 * joins only when the batch plus it stays under the limit.
 */
export function checkAutoBatchableWeight(input: {
  readonly pickingWeight: number;
  readonly otherPickingWeight: number;
  readonly batchMaxWeight: number;
}): boolean {
  if (!input.batchMaxWeight) return true;
  return input.pickingWeight + input.otherPickingWeight <= input.batchMaxWeight;
}

/** `_get_auto_batch_description` (:287-291): the carrier name is appended when batches group by carrier. */
export function computeAutoBatchDescription(input: {
  readonly baseDescription: string;
  readonly groupByCarrier: boolean;
  readonly carrierName: string | null;
}): string {
  if (!input.groupByCarrier || !input.carrierName) return input.baseDescription;
  return input.baseDescription
    ? `${input.baseDescription}, ${input.carrierName}`
    : input.carrierName;
}

/**
 * `_get_carrier_name` (:293-301): the provider key is the delivery type,
 * except for the generic fixed and rule-based methods which use the carrier
 * name; no carrier is None.
 */
export function computeCarrierName(input: {
  readonly hasCarrier: boolean;
  readonly deliveryType: string;
  readonly carrierName: string;
}): string | null {
  if (!input.hasCarrier) return null;
  if (input.deliveryType === 'fixed' || input.deliveryType === 'base_on_rule') {
    return input.carrierName;
  }
  return input.deliveryType;
}

export interface AutoprintReportPlan {
  /** Report xmlids to print, in order, before the super actions. */
  readonly reportXmlIds: readonly string[];
}

/**
 * `_get_autoprint_report_actions` (:303-315): the shipping label report is
 * printed for pickings whose operation type auto-prints carrier labels, and
 * the shipping documents report for those that auto-print export documents.
 */
export function planAutoprintReportActions(input: {
  readonly autoPrintCarrierLabels: boolean;
  readonly autoPrintExportDocuments: boolean;
}): AutoprintReportPlan {
  const reportXmlIds: string[] = [];
  if (input.autoPrintCarrierLabels)
    reportXmlIds.push('stock_delivery.action_report_shipping_labels');
  if (input.autoPrintExportDocuments)
    reportXmlIds.push('stock_delivery.action_report_shipping_docs');
  return { reportXmlIds };
}

export interface DomainFragment {
  readonly field: string;
  readonly operator: '=';
  readonly value: bigint | false;
}

/**
 * `_get_possible_pickings_domain` (:317-321): when the operation type groups
 * batches by carrier, only pickings of the same carrier (or without one) match.
 */
export function buildPossiblePickingsCarrierDomain(input: {
  readonly groupByCarrier: boolean;
  readonly carrierId: bigint | null;
}): DomainFragment | null {
  if (!input.groupByCarrier) return null;
  return { field: 'carrier_id', operator: '=', value: input.carrierId ?? false };
}

/**
 * `_get_possible_batches_domain` (:323-327): the same filter on the batch's
 * pickings' carrier.
 */
export function buildPossibleBatchesCarrierDomain(input: {
  readonly groupByCarrier: boolean;
  readonly carrierId: bigint | null;
}): DomainFragment | null {
  if (!input.groupByCarrier) return null;
  return { field: 'picking_ids.carrier_id', operator: '=', value: input.carrierId ?? false };
}

export interface CompanyCarrier {
  readonly carrierId: bigint;
  readonly companyId: bigint | null;
}

/**
 * `_compute_allowed_carrier_ids` (:36-43) company filter: a carrier without a
 * company or of the picking's company is allowed. The partner/weight/volume
 * filtering (`available_carriers`) is delivery's.
 */
export function selectCompanyCarrierIds(
  carriers: readonly CompanyCarrier[],
  pickingCompanyId: bigint | null,
): bigint[] {
  return carriers
    .filter((carrier) => carrier.companyId == null || carrier.companyId === pickingCompanyId)
    .map((carrier) => carrier.carrierId);
}

/**
 * `_compute_carrier_tracking_url` (:45-48): the tracking link is only asked
 * for when the picking has a carrier and a tracking reference.
 */
export function shouldComputeCarrierTrackingUrl(input: {
  readonly hasCarrier: boolean;
  readonly hasTrackingRef: boolean;
}): boolean {
  return input.hasCarrier && input.hasTrackingRef;
}

/** `_compute_return_label` (:58-63): the attachments named with the carrier's return label prefix. */
export function buildReturnLabelDomain(returnLabelPrefix: string): {
  readonly resModel: string;
  readonly namePattern: string;
} {
  return { resModel: 'stock.picking', namePattern: `${returnLabelPrefix}%` };
}

export interface DeliveryLine {
  readonly lineId: bigint;
  readonly isDelivery: boolean;
  readonly priceUnit: number;
  readonly productId: bigint;
}

/**
 * `_get_matching_delivery_lines` (:194-199): delivery lines of the carrier's
 * product whose price is still zero.
 */
export function selectMatchingDeliveryLineIds(
  lines: readonly DeliveryLine[],
  carrierProductId: bigint,
): bigint[] {
  return lines
    .filter(
      (line) => line.isDelivery && line.priceUnit === 0 && line.productId === carrierProductId,
    )
    .map((line) => line.lineId);
}

/** `_prepare_sale_delivery_line_vals` (:201-206): the real price and the carrier name. */
export function buildSaleDeliveryLineValues(
  carrierPrice: number,
  carrierName: string,
): { readonly price_unit: number; readonly name: string } {
  return { price_unit: carrierPrice, name: carrierName };
}

export interface AddDeliveryCostPlan {
  readonly updateLineIds: readonly bigint[];
  /** Whether a delivery line has to be created first when none matches. */
  readonly createLine: boolean;
}

/**
 * `_add_delivery_cost_to_so` (:208-216): the real cost is written on the
 * matching delivery line, created first when there is none, only for a sale
 * order with a real-cost carrier and a non-zero carrier price.
 */
export function planAddDeliveryCostToSo(input: {
  readonly hasSaleOrder: boolean;
  readonly invoicePolicy: string;
  readonly carrierPrice: number;
  readonly matchingLineIds: readonly bigint[];
}): AddDeliveryCostPlan | null {
  if (!input.hasSaleOrder || input.invoicePolicy !== 'real' || !input.carrierPrice) return null;
  return {
    updateLineIds: input.matchingLineIds,
    createLine: input.matchingLineIds.length === 0,
  };
}

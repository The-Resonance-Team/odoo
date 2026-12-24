// Pure parts of pos_stock's `stock.picking.type` extension: stock report
// flags, reservation method, the archive guard and the picking action.

export interface StockReportFlags {
  autoPrintDeliverySlip: boolean;
  autoPrintReturnSlip: boolean;
  autoPrintReceptionReport: boolean;
  autoPrintReceptionReportLabels: boolean;
  autoPrintProductLabels: boolean;
  autoPrintLotLabels: boolean;
  autoPrintPackages: boolean;
  autoPrintCmrReport?: boolean | null;
}

/** `_compute_has_stock_reports_to_print`: any configured auto-print report. */
export function hasStockReportsToPrint(flags: StockReportFlags): boolean {
  return (
    flags.autoPrintDeliverySlip ||
    flags.autoPrintReturnSlip ||
    flags.autoPrintReceptionReport ||
    flags.autoPrintReceptionReportLabels ||
    flags.autoPrintProductLabels ||
    flags.autoPrintLotLabels ||
    flags.autoPrintPackages ||
    Boolean(flags.autoPrintCmrReport)
  );
}

/** `_compute_hide_reservation_method`: always hidden for the PoS operation type. */
export function computeHideReservationMethod(input: {
  isPosPickingType: boolean;
  base: boolean;
}): boolean {
  return input.isPosPickingType ? true : input.base;
}

export interface PickingTypeArchiveError {
  code: 'picking-type-used-by-pos';
  pickingTypeName: string;
  posConfigName: string;
}

/** `_check_active`: an operation type used by a PoS config cannot be archived. */
export function checkPickingTypeActive(input: {
  active: boolean;
  pickingTypeName: string;
  posConfigName: string | null;
}): PickingTypeArchiveError | null {
  if (input.active || !input.posConfigName) {
    return null;
  }
  return {
    code: 'picking-type-used-by-pos',
    pickingTypeName: input.pickingTypeName,
    posConfigName: input.posConfigName,
  };
}

/** `action_stock_picking` overrides on the window action fetched by xmlid. */
export function buildPickingActionOverrides(input: {
  pickingIds: readonly number[];
  displayName: string;
}): Record<string, unknown> {
  return {
    display_name: input.displayName,
    context: {},
    domain: [['id', 'in', [...input.pickingIds]]],
  };
}

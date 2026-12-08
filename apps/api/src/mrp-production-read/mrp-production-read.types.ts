import type { FirstAvailableSlotResolver, ProductionState } from '@odoo/addon-mrp';

/**
 * Read one manufacturing order with its BoM, components and work orders.
 *
 * `now` and the two resolver seams keep the read deterministic and honest:
 * the ported functions need a transaction time for running timers, and the
 * resource-calendar / workcenter-availability lookups are not ported.
 */
export interface MrpProductionReadInput {
  readonly id: bigint;
  /** Transaction time for open time entries; defaults to new Date(). */
  readonly now?: Date;
  /**
   * mrp.workcenter.productivity.loss._convert_to_duration working hours for a
   * non-productive loss on a workcenter with a resource calendar. That
   * conversion is not ported; without it such an entry throws.
   */
  readonly workingHours?: (start: Date, stop: Date) => number;
  /** mrp.workcenter._get_first_available_slot; without it the duration fallback is used. */
  readonly getFirstAvailableSlot?: FirstAvailableSlotResolver;
}

/** One mrp.workorder time-tracking line (mrp.workcenter.productivity). */
export interface MrpTimeEntryRead {
  readonly id: bigint;
  /** loss_id.loss_type; null is Odoo's False, which behaves as a non-productive loss. */
  readonly lossType: string | null;
  readonly dateStart: Date;
  readonly dateEnd: Date | null;
  readonly duration: number | null;
}

/**
 * One mrp.workorder with the ported duration computes applied.
 * `storedState` is the stored selection: mrp.workorder._compute_state is not
 * applied because its qty_ready/qty_remaining inputs are not ported.
 */
export interface MrpWorkorderRead {
  readonly id: bigint;
  readonly name: string;
  readonly sequence: number | null;
  readonly workcenterId: bigint;
  readonly workcenterName: string | null;
  readonly operationId: bigint | null;
  readonly operationName: string | null;
  readonly storedState: string | null;
  /** Stored qty_produced as exact DECIMAL text (null is Odoo's 0.0). */
  readonly qtyProduced: string | null;
  readonly qtyReportedFromPreviousWo: string | null;
  /** Stored duration_expected in minutes as exact DECIMAL text. */
  readonly durationExpected: string | null;
  /** Stored mrp.workorder.duration, kept for comparison with the computed one. */
  readonly storedDuration: number | null;
  readonly dateStart: Date | null;
  readonly dateFinished: Date | null;
  readonly timeEntries: readonly MrpTimeEntryRead[];
  /** mrp.workorder.get_duration (addon-mrp) over the time entries, in minutes. */
  readonly duration: number;
  /** _compute_duration (addon-mrp): real minutes per produced unit, rounded to 2. */
  readonly durationUnit: number;
  /** _compute_duration deviation, truncated like an Integer field. */
  readonly durationPercent: number;
  /** _compute_progress (addon-mrp), a percentage. */
  readonly progress: number;
  /** _compute_remaining_time (addon-mrp), in minutes. */
  readonly remainingTime: number;
}

/** One mrp.bom.line of the production's BoM. */
export interface MrpBomLineRead {
  readonly id: bigint;
  readonly productId: bigint;
  /** Exact DECIMAL text, in the line unit. */
  readonly productQty: string;
  readonly uomId: bigint;
  readonly sequence: number | null;
  readonly operationId: bigint | null;
}

/**
 * One mrp.routing.workcenter of the production's BoM. `timeCycle` is
 * _compute_time_cycle (addon-mrp) without historical work orders: a computed
 * time mode resolves to its manual duration, Odoo's fallback when no done
 * work order exists. The history average is not read.
 */
export interface MrpBomOperationRead {
  readonly id: bigint;
  readonly name: string;
  readonly workcenterId: bigint;
  readonly sequence: number | null;
  readonly timeMode: string;
  readonly timeCycleManual: number;
  readonly timeModeBatch: number | null;
  readonly timeCycle: number;
}

/** The production's mrp.bom with the ported master-data counts. */
export interface MrpBomRead {
  readonly id: bigint;
  readonly code: string | null;
  readonly type: string;
  readonly productId: bigint | null;
  readonly productTemplateId: bigint;
  /** Exact DECIMAL text, the BoM batch size. */
  readonly productQty: string;
  readonly uomId: bigint;
  readonly produceDelayDays: number;
  readonly readyToProduce: string;
  readonly continuous: boolean;
  /** mrp.bom._compute_component_count (addon-mrp). */
  readonly componentCount: number;
  /** mrp.bom._compute_operation_count (addon-mrp). */
  readonly operationCount: number;
  readonly lines: readonly MrpBomLineRead[];
  readonly operations: readonly MrpBomOperationRead[];
}

/**
 * One component of the production (a mrp.production.move_raw_ids stock.move,
 * scrap excluded like the Odoo domain). stock.move.forecast_availability and
 * forecast_expected_date are not stored columns and their computes are not
 * ported, so components_availability is not exposed.
 */
export interface MrpComponentRead {
  readonly moveId: bigint;
  readonly productId: bigint;
  readonly uomId: bigint;
  /** stock.move.state; null reads as Odoo's 'draft' default. */
  readonly state: string;
  readonly picked: boolean;
  /** stock.move.product_qty as exact DECIMAL text. */
  readonly productQty: string | null;
  readonly productUomQty: string;
  readonly bomLineId: bigint | null;
  readonly workorderId: bigint | null;
}

/** One mrp.production aggregate: header, BoM, components and work orders. */
export interface MrpProductionReadResult {
  readonly id: bigint;
  readonly name: string | null;
  readonly origin: string | null;
  readonly companyId: bigint;
  readonly productId: bigint;
  readonly uomId: bigint;
  readonly bomId: bigint | null;
  /** mrp.production._compute_state (addon-mrp) over the read moves and work orders. */
  readonly state: ProductionState;
  /** Stored mrp.production.state, kept for comparison. */
  readonly storedState: string | null;
  /** mrp.production._compute_product_qty (addon-mrp). */
  readonly productQty: number;
  /** Stored product_qty as exact DECIMAL text. */
  readonly storedProductQty: string;
  readonly qtyProducing: string | null;
  readonly dateStart: Date;
  /** _compute_date_deadline (addon-mrp) from the finished moves. */
  readonly dateDeadline: Date | null;
  /** _compute_date_finished (addon-mrp); the workcenter slot lookup is a seam. */
  readonly dateFinished: Date | null;
  readonly isPlanned: boolean;
  readonly isLocked: boolean;
  readonly priority: string | null;
  readonly reservationState: string | null;
  readonly bom: MrpBomRead | null;
  readonly components: readonly MrpComponentRead[];
  readonly workorders: readonly MrpWorkorderRead[];
}

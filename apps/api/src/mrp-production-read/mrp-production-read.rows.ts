/** Prisma selects and their row shapes for the MRP production read service. */

/** A Prisma Decimal: exact text, never a JS number. */
export interface DecimalLike {
  toString(): string;
}

/** Odoo float columns read NULL as 0.0; a JS number is the field's float domain. */
export function decimalNumber(value: DecimalLike | null): number {
  return value === null ? 0 : Number(value);
}

/** Exact DECIMAL text for the result object, null kept as null. */
export function decimalText(value: DecimalLike | null): string | null {
  return value === null ? null : value.toString();
}

export const BOM_LINE_SELECT = {
  id: true,
  productId: true,
  productQty: true,
  uomId: true,
  sequence: true,
  operationId: true,
} as const;

export interface BomLineRow {
  readonly id: bigint;
  readonly productId: bigint;
  readonly productQty: DecimalLike;
  readonly uomId: bigint;
  readonly sequence: number | null;
  readonly operationId: bigint | null;
}

export const BOM_OPERATION_SELECT = {
  id: true,
  name: true,
  workcenterId: true,
  sequence: true,
  timeMode: true,
  timeCycleManual: true,
  timeModeBatch: true,
} as const;

export interface BomOperationRow {
  readonly id: bigint;
  readonly name: string;
  readonly workcenterId: bigint;
  readonly sequence: number | null;
  readonly timeMode: string | null;
  readonly timeCycleManual: number | null;
  readonly timeModeBatch: number | null;
}

export const BOM_SELECT = {
  id: true,
  code: true,
  type: true,
  productId: true,
  productTmplId: true,
  productQty: true,
  uomId: true,
  produceDelay: true,
  readyToProduce: true,
  continuous: true,
  mrpBomLines: { select: BOM_LINE_SELECT, orderBy: { id: 'asc' } },
  mrpRoutingWorkcenters: { select: BOM_OPERATION_SELECT, orderBy: { id: 'asc' } },
} as const;

export interface BomRow {
  readonly id: bigint;
  readonly code: string | null;
  readonly type: string;
  readonly productId: bigint | null;
  readonly productTmplId: bigint;
  readonly productQty: DecimalLike;
  readonly uomId: bigint;
  readonly produceDelay: number | null;
  readonly readyToProduce: string;
  readonly continuous: boolean | null;
  readonly mrpBomLines: readonly BomLineRow[];
  readonly mrpRoutingWorkcenters: readonly BomOperationRow[];
}

export const WORKORDER_TIME_SELECT = {
  id: true,
  dateStart: true,
  dateEnd: true,
  duration: true,
  workcenter: { select: { resourceCalendarId: true } },
  loss: { select: { loss: { select: { lossType: true } } } },
} as const;

export interface WorkorderTimeRow {
  readonly id: bigint;
  readonly dateStart: Date;
  readonly dateEnd: Date | null;
  readonly duration: number | null;
  readonly workcenter: { readonly resourceCalendarId: bigint | null };
  readonly loss: { readonly loss: { readonly lossType: string } | null };
}

export const WORKORDER_SELECT = {
  id: true,
  name: true,
  sequence: true,
  workcenterId: true,
  operationId: true,
  state: true,
  qtyProduced: true,
  qtyReportedFromPreviousWo: true,
  durationExpected: true,
  duration: true,
  dateStart: true,
  dateFinished: true,
  workcenter: { select: { id: true, name: true, resourceCalendarId: true } },
  operation: { select: { id: true, name: true } },
  mrpWorkcenterProductivities: { select: WORKORDER_TIME_SELECT, orderBy: { id: 'asc' } },
} as const;

export interface WorkorderRow {
  readonly id: bigint;
  readonly name: string;
  readonly sequence: number | null;
  readonly workcenterId: bigint;
  readonly operationId: bigint | null;
  readonly state: string | null;
  readonly qtyProduced: DecimalLike | null;
  readonly qtyReportedFromPreviousWo: DecimalLike | null;
  readonly durationExpected: DecimalLike | null;
  readonly duration: number | null;
  readonly dateStart: Date | null;
  readonly dateFinished: Date | null;
  readonly workcenter: {
    readonly id: bigint;
    readonly name: string | null;
    readonly resourceCalendarId: bigint | null;
  };
  readonly operation: { readonly id: bigint; readonly name: string } | null;
  readonly mrpWorkcenterProductivities: readonly WorkorderTimeRow[];
}

export const PRODUCTION_SELECT = {
  id: true,
  name: true,
  origin: true,
  state: true,
  companyId: true,
  productId: true,
  uomId: true,
  bomId: true,
  productQty: true,
  qtyProducing: true,
  dateStart: true,
  dateDeadline: true,
  dateFinished: true,
  isPlanned: true,
  isLocked: true,
  priority: true,
  reservationState: true,
  bom: { select: BOM_SELECT },
  mrpWorkorders: { select: WORKORDER_SELECT, orderBy: { id: 'asc' } },
} as const;

export interface ProductionRow {
  readonly id: bigint;
  readonly name: string | null;
  readonly origin: string | null;
  readonly state: string | null;
  readonly companyId: bigint;
  readonly productId: bigint;
  readonly uomId: bigint;
  readonly bomId: bigint | null;
  readonly productQty: DecimalLike;
  readonly qtyProducing: DecimalLike | null;
  readonly dateStart: Date;
  readonly dateDeadline: Date | null;
  readonly dateFinished: Date | null;
  readonly isPlanned: boolean | null;
  readonly isLocked: boolean | null;
  readonly priority: string | null;
  readonly reservationState: string | null;
  readonly bom: BomRow | null;
  readonly mrpWorkorders: readonly WorkorderRow[];
}

export const RAW_MOVE_SELECT = {
  bomLineId: true,
  workorderId: true,
  stockMove: {
    select: {
      id: true,
      productId: true,
      uomId: true,
      state: true,
      picked: true,
      productQty: true,
      productUomQty: true,
    },
  },
} as const;

export interface RawMoveRow {
  readonly bomLineId: bigint | null;
  readonly workorderId: bigint | null;
  readonly stockMove: {
    readonly id: bigint;
    readonly productId: bigint;
    readonly uomId: bigint;
    readonly state: string | null;
    readonly picked: boolean | null;
    readonly productQty: DecimalLike | null;
    readonly productUomQty: DecimalLike;
  };
}

export const FINISHED_MOVE_SELECT = {
  stockMove: { select: { state: true, dateDeadline: true } },
} as const;

export interface FinishedMoveRow {
  readonly stockMove: {
    readonly state: string | null;
    readonly dateDeadline: Date | null;
  };
}

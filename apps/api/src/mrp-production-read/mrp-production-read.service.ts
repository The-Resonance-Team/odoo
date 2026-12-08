import { Injectable } from '@nestjs/common';
import {
  computeComponentCount,
  computeDateDeadline,
  computeDateFinished,
  computeDuration,
  computeOperationCount,
  computeProgress,
  computeProductQty,
  computeProductionState,
  computeRemainingTime,
  computeTimeCycle,
  getDuration,
} from '@odoo/addon-mrp';
import { PrismaService } from '@odoo/pkg-db';

import { assertId } from '../common/read-input';
import {
  FINISHED_MOVE_SELECT,
  PRODUCTION_SELECT,
  RAW_MOVE_SELECT,
  decimalNumber,
  decimalText,
} from './mrp-production-read.rows';

import type { ProductionState, WorkorderState } from '@odoo/addon-mrp';
import type {
  FinishedMoveRow,
  ProductionRow,
  RawMoveRow,
  WorkorderRow,
} from './mrp-production-read.rows';
import type {
  MrpBomRead,
  MrpComponentRead,
  MrpProductionReadInput,
  MrpProductionReadResult,
  MrpWorkorderRead,
} from './mrp-production-read.types';

/** mrp.production.state is CHECK-constrained; null is a record without a state. */
function productionStateOf(value: string | null): ProductionState | null {
  return value as ProductionState | null;
}

/** mrp.workorder.state is CHECK-constrained; null reads as Odoo's 'ready' default. */
function workorderStateOf(value: string | null): WorkorderState {
  return (value ?? 'ready') as WorkorderState;
}

/**
 * Read-only manufacturing order (mrp.production) through Prisma, normalized
 * with the pure addon-mrp ports: the state, product quantity and dates of the
 * production (addon-mrp production core), the BoM's component/operation
 * counts and operation cycle (BOM master data), and each work order's real
 * duration, progress and remaining time over its time-tracking entries
 * (workorder core).
 *
 * Components are the production's move_raw_ids (scrap excluded like the Odoo
 * domain); finished moves feed the state and deadline computes. No write, no
 * route, no authorization of its own: the caller must be trusted internal
 * code. Components availability, workorder state and workorder expected
 * duration are not computed: their inputs (forecast availability, qty_ready /
 * qty_remaining, historical time cycles) are unported computes. Company
 * record rules are not modelled either. A calendar-based non-productive time
 * entry needs the `workingHours` seam; without it the port throws.
 */
@Injectable()
export class MrpProductionReadService {
  constructor(private readonly prisma: PrismaService) {}

  async getProductionOrder(input: MrpProductionReadInput): Promise<MrpProductionReadResult | null> {
    const id = assertId(input.id, 'id');
    const production = await this.prisma.client.mrpProduction.findUnique({
      where: { id },
      select: PRODUCTION_SELECT,
    });
    if (production === null) return null;
    // Odoo's move_raw_ids / move_finished_ids domain is is_scrap = False; a
    // NULL column is Odoo's unset default and reads as false.
    const notScrap = { OR: [{ isScrap: false }, { isScrap: null }] };
    const [rawMoves, finishedMoves] = await Promise.all([
      this.prisma.client.stockMoveMrp.findMany({
        where: { rawMaterialProductionId: id, stockMove: notScrap },
        select: RAW_MOVE_SELECT,
        orderBy: { stockMoveId: 'asc' },
      }),
      this.prisma.client.stockMoveMrp.findMany({
        where: { productionId: id, stockMove: notScrap },
        select: FINISHED_MOVE_SELECT,
        orderBy: { stockMoveId: 'asc' },
      }),
    ]);
    return this.toResult(production, rawMoves, finishedMoves, input);
  }

  private toResult(
    row: ProductionRow,
    rawMoves: readonly RawMoveRow[],
    finishedMoves: readonly FinishedMoveRow[],
    input: MrpProductionReadInput,
  ): MrpProductionReadResult {
    const bom = row.bom;
    return {
      id: row.id,
      name: row.name,
      origin: row.origin,
      companyId: row.companyId,
      productId: row.productId,
      uomId: row.uomId,
      bomId: row.bomId,
      state: computeProductionState({
        state: productionStateOf(row.state),
        // mrp.production.uom_id is required by the schema.
        hasUom: true,
        isPersisted: true,
        rawMoves: rawMoves.map((move) => ({
          state: move.stockMove.state ?? 'draft',
          picked: move.stockMove.picked ?? false,
        })),
        finishedMoves: finishedMoves.map((move) => ({ state: move.stockMove.state ?? 'draft' })),
        workorderStates: row.mrpWorkorders.map((workorder) => workorder.state ?? 'ready'),
      }),
      storedState: row.state,
      productQty: computeProductQty({
        state: row.state ?? 'draft',
        bomId: row.bomId,
        // A persisted record is its own origin: no pending onchange BoM.
        originBomId: row.bomId,
        bomProductQty: bom === null ? 0 : decimalNumber(bom.productQty),
        productQty: decimalNumber(row.productQty),
      }),
      storedProductQty: row.productQty.toString(),
      qtyProducing: decimalText(row.qtyProducing),
      dateStart: row.dateStart,
      dateDeadline: computeDateDeadline({
        dateDeadline: row.dateDeadline,
        finishedMoveDeadlines: finishedMoves.map((move) => move.stockMove.dateDeadline),
      }),
      dateFinished: computeDateFinished({
        dateStart: row.dateStart,
        isPlanned: row.isPlanned ?? false,
        state: row.state ?? 'draft',
        produceDelayDays: bom?.produceDelay ?? 0,
        workorders: row.mrpWorkorders.map((workorder) => ({
          workcenterId: workorder.workcenterId,
          durationExpected: decimalNumber(workorder.durationExpected),
        })),
        getFirstAvailableSlot: input.getFirstAvailableSlot,
        dateFinished: row.dateFinished,
      }),
      isPlanned: row.isPlanned ?? false,
      isLocked: row.isLocked ?? false,
      priority: row.priority,
      reservationState: row.reservationState,
      bom: bom === null ? null : this.toBom(bom),
      components: rawMoves.map((move) => this.toComponent(move)),
      workorders: row.mrpWorkorders.map((workorder) => this.toWorkorder(workorder, input)),
    };
  }

  private toBom(row: NonNullable<ProductionRow['bom']>): MrpBomRead {
    return {
      id: row.id,
      code: row.code,
      type: row.type,
      productId: row.productId,
      productTemplateId: row.productTmplId,
      productQty: row.productQty.toString(),
      uomId: row.uomId,
      produceDelayDays: row.produceDelay ?? 0,
      readyToProduce: row.readyToProduce,
      continuous: row.continuous ?? false,
      componentCount: computeComponentCount({
        bomId: row.id,
        originComponentCount: 0,
        bomLineCount: row.mrpBomLines.length,
      }),
      operationCount: computeOperationCount(
        row.mrpRoutingWorkcenters.map((operation) => operation.id),
      ),
      lines: row.mrpBomLines.map((line) => ({
        id: line.id,
        productId: line.productId,
        productQty: line.productQty.toString(),
        uomId: line.uomId,
        sequence: line.sequence,
        operationId: line.operationId,
      })),
      operations: row.mrpRoutingWorkcenters.map((operation) => {
        const timeMode = operation.timeMode ?? 'manual';
        const timeCycleManual = operation.timeCycleManual ?? 0;
        return {
          id: operation.id,
          name: operation.name,
          workcenterId: operation.workcenterId,
          sequence: operation.sequence,
          timeMode,
          timeCycleManual,
          timeModeBatch: operation.timeModeBatch,
          // No historical work orders are read; a computed mode keeps manual.
          timeCycle: computeTimeCycle({ timeMode, timeCycleManual }),
        };
      }),
    };
  }

  private toComponent(row: RawMoveRow): MrpComponentRead {
    return {
      moveId: row.stockMove.id,
      productId: row.stockMove.productId,
      uomId: row.stockMove.uomId,
      state: row.stockMove.state ?? 'draft',
      picked: row.stockMove.picked ?? false,
      productQty: decimalText(row.stockMove.productQty),
      productUomQty: row.stockMove.productUomQty.toString(),
      bomLineId: row.bomLineId,
      workorderId: row.workorderId,
    };
  }

  private toWorkorder(row: WorkorderRow, input: MrpProductionReadInput): MrpWorkorderRead {
    const state = workorderStateOf(row.state);
    const durationExpected = decimalNumber(row.durationExpected);
    const entries = row.mrpWorkcenterProductivities.map((entry) => ({
      dateStart: entry.dateStart,
      dateEnd: entry.dateEnd,
      // Odoo's False loss type behaves as a non-productive loss.
      lossType: entry.loss.loss?.lossType ?? '',
      // _convert_to_duration reads the productivity's own workcenter calendar.
      workcenterHasCalendar: entry.workcenter.resourceCalendarId !== null,
    }));
    const duration = getDuration(
      entries,
      input.now ?? new Date(),
      input.workingHours === undefined ? {} : { workingHours: input.workingHours },
    );
    const normalized = computeDuration({
      duration,
      qtyProduced: decimalNumber(row.qtyProduced),
      durationExpected,
    });
    return {
      id: row.id,
      name: row.name,
      sequence: row.sequence,
      workcenterId: row.workcenterId,
      workcenterName: row.workcenter.name,
      operationId: row.operationId,
      operationName: row.operation?.name ?? null,
      storedState: row.state,
      qtyProduced: decimalText(row.qtyProduced),
      qtyReportedFromPreviousWo: decimalText(row.qtyReportedFromPreviousWo),
      durationExpected: decimalText(row.durationExpected),
      storedDuration: row.duration,
      dateStart: row.dateStart,
      dateFinished: row.dateFinished,
      timeEntries: row.mrpWorkcenterProductivities.map((entry) => ({
        id: entry.id,
        lossType: entry.loss.loss?.lossType ?? null,
        dateStart: entry.dateStart,
        dateEnd: entry.dateEnd,
        duration: entry.duration,
      })),
      duration: normalized.duration,
      durationUnit: normalized.durationUnit,
      durationPercent: normalized.durationPercent,
      progress: computeProgress({ state, duration, durationExpected }),
      remainingTime: computeRemainingTime({ state, durationExpected, duration }),
    };
  }
}

import type { Client } from 'pg';

/** The seeded rows of the MRP production read integration test. */
export interface MrpProductionReadSeed {
  readonly companyId: bigint;
  readonly uomId: bigint;
  readonly productId: bigint;
  readonly componentProductId: bigint;
  readonly workcenterId: bigint;
  readonly bomId: bigint;
  readonly bomLineId: bigint;
  readonly operationId: bigint;
  readonly workorderId: bigint;
  readonly productionId: bigint;
  readonly productionWithoutWorkordersId: bigint;
  readonly componentMoveId: bigint;
  readonly finishedDeadline: Date;
}

/**
 * Seeds one company with units, a finished and a component product, stock
 * locations and a manufacturing operation type, a workcenter with its resource
 * and calendar, a BoM with one component line and one operation, and two
 * manufacturing orders: one confirmed with a component move, a finished move
 * and a workorder carrying three time entries, and one draft without
 * workorders.
 */
export async function seedMrpProductionRead(db: Client): Promise<MrpProductionReadSeed> {
  const id = async (sql: string, params: unknown[] = []): Promise<bigint> =>
    BigInt((await db.query<{ id: string }>(sql, params)).rows[0]!.id);

  const currencyId = await id(
    `INSERT INTO "Currency" (code, symbol) VALUES ('USD', '$') RETURNING id`,
  );
  const partnerId = await id(`INSERT INTO "Partner" (name) VALUES ('Read Co') RETURNING id`);
  const companyId = await id(
    `INSERT INTO "Company" (name, partner_id, currency_id) VALUES ('Read Co', $1, $2) RETURNING id`,
    [partnerId, currencyId],
  );
  const uomId = await id(
    `INSERT INTO "UnitOfMeasure" (name, relative_factor, factor)
     VALUES ('{"en_US":"Units"}'::jsonb, 1, 1) RETURNING id`,
  );
  const productTemplateId = await id(
    `INSERT INTO "ProductTemplate" (name, type, service_tracking, uom_id, base_unit_count)
     VALUES ('{"en_US":"Chair"}'::jsonb, 'consu', 'no', $1, 1) RETURNING id`,
    [uomId],
  );
  const productId = await id(
    `INSERT INTO "ProductVariant" (template_id, base_unit_count) VALUES ($1, 1) RETURNING id`,
    [productTemplateId],
  );
  const componentTemplateId = await id(
    `INSERT INTO "ProductTemplate" (name, type, service_tracking, uom_id, base_unit_count)
     VALUES ('{"en_US":"Wood"}'::jsonb, 'consu', 'no', $1, 1) RETURNING id`,
    [uomId],
  );
  const componentProductId = await id(
    `INSERT INTO "ProductVariant" (template_id, base_unit_count) VALUES ($1, 1) RETURNING id`,
    [componentTemplateId],
  );
  const stockLocationId = await id(
    `INSERT INTO "StockLocation" (name, usage) VALUES ('WH/Stock', 'internal') RETURNING id`,
  );
  const productionLocationId = await id(
    `INSERT INTO "StockLocation" (name, usage) VALUES ('WH/Production', 'production') RETURNING id`,
  );
  const pickingTypeId = await id(
    `INSERT INTO "StockPickingType"
       (name, code, move_type, company_id, default_location_src_id, default_location_dest_id,
        create_backorder, reservation_method)
     VALUES ('{"en_US":"Manufacturing"}'::jsonb, 'mrp_operation', 'direct', $1, $2, $3, 'ask',
             'at_confirm') RETURNING id`,
    [companyId, stockLocationId, productionLocationId],
  );
  const calendarId = await id(
    `INSERT INTO "ResourceCalendar" (calendar_type, name)
     VALUES ('fixed', 'Standard 40 hours/week') RETURNING id`,
  );
  const resourceId = await id(
    `INSERT INTO "ResourceResource"
       (calendar_id, name, resource_type, time_efficiency, tz)
     VALUES ($1, 'Assembly line', 'material', 100, 'UTC') RETURNING id`,
    [calendarId],
  );
  const workcenterId = await id(
    `INSERT INTO "MrpWorkcenter"
       (name, resource_id, resource_calendar_id, sequence, time_efficiency, time_start, time_stop)
     VALUES ('Assembly', $1, $2, 1, 100, 0, 0) RETURNING id`,
    [resourceId, calendarId],
  );
  const bomId = await id(
    `INSERT INTO "MrpBom"
       (product_tmpl_id, product_id, product_qty, ready_to_produce, type, uom_id, produce_delay,
        continuous, sequence)
     VALUES ($1, $2, 2, 'asap', 'normal', $3, 0, false, 1) RETURNING id`,
    [productTemplateId, productId, uomId],
  );
  const bomLineId = await id(
    `INSERT INTO "MrpBomLine" (bom_id, product_id, product_qty, uom_id, sequence)
     VALUES ($1, $2, 3, $3, 1) RETURNING id`,
    [bomId, componentProductId, uomId],
  );
  const operationId = await id(
    `INSERT INTO "MrpRoutingWorkcenter"
       (bom_id, name, workcenter_id, sequence, time_mode, time_cycle_manual, time_mode_batch)
     VALUES ($1, 'Assemble', $2, 10, 'manual', 15, 10) RETURNING id`,
    [bomId, workcenterId],
  );

  const production = async (name: string, state: string, productQty: number): Promise<bigint> =>
    id(
      `INSERT INTO "MrpProduction"
         (company_id, date_start, location_dest_id, location_src_id, picking_type_id, product_id,
          product_qty, uom_id, bom_id, name, state, is_planned, priority)
       VALUES ($1, '2026-01-05 08:00:00+00', $2, $3, $4, $5, $6, $7, $8, $9, $10, false, '0')
       RETURNING id`,
      [
        companyId,
        productionLocationId,
        stockLocationId,
        pickingTypeId,
        productId,
        productQty,
        uomId,
        bomId,
        name,
        state,
      ],
    );
  const productionId = await production('MO/0001', 'confirmed', 6);
  const productionWithoutWorkordersId = await production('MO/0002', 'draft', 4);

  const move = async (product: bigint, productQty: number, state: string, picked: boolean) =>
    id(
      `INSERT INTO "StockMove"
         (date, company_id, product_id, uom_id, location_id, location_dest_id, product_uom_qty,
          procure_method, state, product_qty, picked, picking_type_id)
       VALUES (now(), $1, $2, $3, $4, $5, $6, 'make_to_stock', $7, $6, $8, $9)
       RETURNING id`,
      [
        companyId,
        product,
        uomId,
        stockLocationId,
        productionLocationId,
        productQty,
        state,
        picked,
        pickingTypeId,
      ],
    );
  const componentMoveId = await move(componentProductId, 9, 'assigned', true);
  const finishedDeadline = new Date('2026-01-06T17:00:00.000Z');
  const finishedMoveId = await id(
    `INSERT INTO "StockMove"
       (date, company_id, product_id, uom_id, location_id, location_dest_id, product_uom_qty,
        procure_method, state, product_qty, picked, picking_type_id, date_deadline)
     VALUES (now(), $1, $2, $3, $4, $5, 6, 'make_to_stock', 'confirmed', 6, false, $6, $7)
     RETURNING id`,
    [
      companyId,
      productId,
      uomId,
      productionLocationId,
      stockLocationId,
      pickingTypeId,
      finishedDeadline,
    ],
  );
  const workorderId = await id(
    `INSERT INTO "MrpWorkorder"
       (production_id, workcenter_id, operation_id, name, sequence, state, qty_produced,
        qty_reported_from_previous_wo, duration_expected, date_start)
     VALUES ($1, $2, $3, 'Assemble', 10, 'progress', 1, 0, 30, '2026-01-05 08:00:00+00')
     RETURNING id`,
    [productionId, workcenterId, operationId],
  );
  await db.query(
    `INSERT INTO "StockMoveMrp"
       (stock_move_id, raw_material_production_id, bom_line_id, workorder_id)
     VALUES ($1, $2, $3, $4)`,
    [componentMoveId, productionId, bomLineId, workorderId],
  );
  await db.query(`INSERT INTO "StockMoveMrp" (stock_move_id, production_id) VALUES ($1, $2)`, [
    finishedMoveId,
    productionId,
  ]);

  const productiveTypeId = await id(
    `INSERT INTO "MrpWorkcenterProductivityLossType" (loss_type) VALUES ('productive') RETURNING id`,
  );
  const performanceTypeId = await id(
    `INSERT INTO "MrpWorkcenterProductivityLossType" (loss_type) VALUES ('performance') RETURNING id`,
  );
  const productiveLossId = await id(
    `INSERT INTO "MrpWorkcenterProductivityLoss" (loss_id, name, manual, sequence)
     VALUES ($1, '{"en_US":"Productive Time"}'::jsonb, false, 1) RETURNING id`,
    [productiveTypeId],
  );
  const performanceLossId = await id(
    `INSERT INTO "MrpWorkcenterProductivityLoss" (loss_id, name, manual, sequence)
     VALUES ($1, '{"en_US":"Performance Loss"}'::jsonb, false, 2) RETURNING id`,
    [performanceTypeId],
  );
  const entry = async (
    lossId: bigint,
    start: string,
    end: string,
    duration: number,
  ): Promise<bigint> =>
    id(
      `INSERT INTO "MrpWorkcenterProductivity"
         (company_id, date_start, date_end, loss_id, workcenter_id, workorder_id, duration)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [companyId, start, end, lossId, workcenterId, workorderId, duration],
    );
  await entry(productiveLossId, '2026-01-05 08:00:00+00', '2026-01-05 08:10:00+00', 10);
  await entry(productiveLossId, '2026-01-05 08:10:00+00', '2026-01-05 08:20:00+00', 10);
  await entry(performanceLossId, '2026-01-05 08:20:00+00', '2026-01-05 08:25:00+00', 5);

  return {
    companyId,
    uomId,
    productId,
    componentProductId,
    workcenterId,
    bomId,
    bomLineId,
    operationId,
    workorderId,
    productionId,
    productionWithoutWorkordersId,
    componentMoveId,
    finishedDeadline,
  };
}

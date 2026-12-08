import type { Client } from 'pg';

/** The seeded rows of the sale flow read integration test. */
export interface SaleFlowSeed {
  readonly companyId: bigint;
  readonly customerId: bigint;
  readonly confirmedOrderId: bigint;
  readonly confirmedOrderLineId: bigint;
  readonly confirmedOrderLineToInvoiceId: bigint;
  readonly noDeliveryOrderId: bigint;
  readonly cancelledOrderId: bigint;
  readonly deliveryPickingId: bigint;
  readonly deliveryMoveId: bigint;
  readonly cancelledPickingId: bigint;
  readonly invoiceId: bigint;
  readonly entryMoveId: bigint;
}

/**
 * Seeds one company with a customer, a product, stock locations and a delivery
 * picking type, an account journal and two accounts, and three sale orders:
 * one confirmed with a done delivery and a posted invoice (plus a linked entry
 * move that is not a sale document), one confirmed without deliveries, and one
 * cancelled with a cancelled delivery.
 */
export async function seedSaleFlow(db: Client): Promise<SaleFlowSeed> {
  const id = async (sql: string, params: unknown[] = []): Promise<bigint> =>
    BigInt((await db.query<{ id: string }>(sql, params)).rows[0]!.id);

  const currencyId = await id(
    `INSERT INTO "Currency" (code, symbol) VALUES ('USD', '$') RETURNING id`,
  );
  const companyPartnerId = await id(
    `INSERT INTO "Partner" (name, is_company, active) VALUES ('Flow Co', true, true) RETURNING id`,
  );
  const customerId = await id(`INSERT INTO "Partner" (name) VALUES ('Customer') RETURNING id`);
  const companyId = await id(
    `INSERT INTO "Company" (name, partner_id, currency_id) VALUES ('Flow Co', $1, $2) RETURNING id`,
    [companyPartnerId, currencyId],
  );
  const uomId = await id(
    `INSERT INTO "UnitOfMeasure" (name, relative_factor, factor)
     VALUES ('{"en_US":"Units"}'::jsonb, 1, 1) RETURNING id`,
  );
  const templateId = await id(
    `INSERT INTO "ProductTemplate" (name, type, service_tracking, uom_id, base_unit_count)
     VALUES ('{"en_US":"Widget"}'::jsonb, 'consu', 'no', $1, 1) RETURNING id`,
    [uomId],
  );
  const productId = await id(
    `INSERT INTO "ProductVariant" (template_id, base_unit_count) VALUES ($1, 1) RETURNING id`,
    [templateId],
  );
  const stockLocationId = await id(
    `INSERT INTO "StockLocation" (name, usage) VALUES ('WH/Stock', 'internal') RETURNING id`,
  );
  const customerLocationId = await id(
    `INSERT INTO "StockLocation" (name, usage) VALUES ('Partners/Customers', 'customer') RETURNING id`,
  );
  const pickingTypeId = await id(
    `INSERT INTO "StockPickingType"
       (name, code, move_type, company_id, default_location_src_id, default_location_dest_id,
        create_backorder, reservation_method)
     VALUES ('{"en_US":"Delivery Orders"}'::jsonb, 'outgoing', 'direct', $1, $2, $3, 'ask',
             'at_confirm') RETURNING id`,
    [companyId, stockLocationId, customerLocationId],
  );
  const incomeAccountId = await id(
    `INSERT INTO "AccountAccount" (name, account_type)
     VALUES ('{"en_US":"Income"}'::jsonb, 'income') RETURNING id`,
  );
  const receivableAccountId = await id(
    `INSERT INTO "AccountAccount" (name, account_type)
     VALUES ('{"en_US":"Receivable"}'::jsonb, 'asset_receivable') RETURNING id`,
  );
  const journalId = await id(
    `INSERT INTO "AccountJournal"
       (code, company_id, invoice_reference_model, invoice_reference_type, name, type)
     VALUES ('SAL', $1, 'odoo', 'invoice', '{"en_US":"Sales"}'::jsonb, 'sale') RETURNING id`,
    [companyId],
  );

  const order = async (
    name: string,
    state: string,
    invoiceStatus: string,
    deliveryStatus: string | null,
  ): Promise<bigint> =>
    id(
      `INSERT INTO "sale_order"
         (company_id, date_order, document_tax_mode, name, partner_id, partner_invoice_id,
          partner_shipping_id, state, currency_id, invoice_status, delivery_status,
          amount_untaxed, amount_tax, amount_total, invoicing_closed)
       VALUES ($1, now(), 'tax_excluded', $2, $3, $3, $3, $4, $5, $6, $7, 100, 10, 110, false)
       RETURNING id`,
      [companyId, name, customerId, state, currencyId, invoiceStatus, deliveryStatus],
    );
  const orderLine = async (
    orderId: bigint,
    invoiceStatus: string,
    state: string,
  ): Promise<bigint> =>
    id(
      `INSERT INTO "sale_order_line"
         (customer_lead, order_id, price_unit, product_uom_qty, state, product_id, name,
          invoice_status, qty_delivered, qty_invoiced, qty_to_invoice, display_type,
          is_downpayment, product_uom_id)
       VALUES (0, $1, 100, 1, $2, $3, 'Widget', $4, 1, 0, 1, NULL, false, $5) RETURNING id`,
      [orderId, state, productId, invoiceStatus, uomId],
    );
  const picking = async (
    orderId: bigint,
    name: string,
    state: string,
    moveState: string,
  ): Promise<{ pickingId: bigint; moveId: bigint }> => {
    const pickingId = await id(
      `INSERT INTO "StockPicking"
         (move_type, location_id, location_dest_id, picking_type_id, name, state, origin,
          partner_id, company_id, scheduled_date, date_done)
       VALUES ('direct', $1, $2, $3, $4, $5, 'SO test', $6, $7, now(),
               CASE WHEN $5 = 'done' THEN now() ELSE NULL END)
       RETURNING id`,
      [stockLocationId, customerLocationId, pickingTypeId, name, state, customerId, companyId],
    );
    const moveId = await id(
      `INSERT INTO "StockMove"
         (date, company_id, product_id, uom_id, location_id, location_dest_id, product_uom_qty,
          procure_method, state, picking_id, is_scrap, quantity, product_qty, picking_type_id)
       VALUES (now(), $1, $2, $3, $4, $5, 1, 'make_to_stock', $6, $7, false, 1, 1, $8)
       RETURNING id`,
      [
        companyId,
        productId,
        uomId,
        stockLocationId,
        customerLocationId,
        moveState,
        pickingId,
        pickingTypeId,
      ],
    );
    await db.query(
      `INSERT INTO "StockPickingSaleStock" (stock_picking_id, sale_id) VALUES ($1, $2)`,
      [pickingId, orderId],
    );
    return { pickingId, moveId };
  };
  const moveToLine = async (moveId: bigint, lineId: bigint): Promise<void> => {
    await db.query(
      `INSERT INTO "StockMoveSaleStock" (stock_move_id, sale_line_id) VALUES ($1, $2)`,
      [moveId, lineId],
    );
  };

  const confirmedOrderId = await order('SO-FLOW-1', 'sale', 'to invoice', 'pending');
  const confirmedOrderLineId = await orderLine(confirmedOrderId, 'invoiced', 'sale');
  const confirmedOrderLineToInvoiceId = await orderLine(confirmedOrderId, 'to invoice', 'sale');
  const noDeliveryOrderId = await order('SO-FLOW-2', 'sale', 'no', null);
  await orderLine(noDeliveryOrderId, 'no', 'sale');
  const cancelledOrderId = await order('SO-FLOW-3', 'cancel', 'no', null);
  const cancelledOrderLineId = await orderLine(cancelledOrderId, 'no', 'cancel');

  const delivery = await picking(confirmedOrderId, 'WH/OUT/0001', 'done', 'done');
  await moveToLine(delivery.moveId, confirmedOrderLineId);
  const cancelled = await picking(cancelledOrderId, 'WH/OUT/0002', 'cancel', 'cancel');
  await moveToLine(cancelled.moveId, cancelledOrderLineId);

  const invoiceId = await id(
    `INSERT INTO "AccountMove"
       (auto_post, currency_id, date, journal_id, move_type, review_state, state,
        document_tax_mode, name, partner_id, invoice_origin, payment_state, invoice_date,
        amount_untaxed, amount_tax, amount_total)
     VALUES ('no', $1, current_date, $2, 'out_invoice', 'todo', 'posted', 'tax_excluded',
             'INV/2026/0001', $3, 'SO-FLOW-1', 'not_paid', current_date, 100, 10, 110)
     RETURNING id`,
    [currencyId, journalId, customerId],
  );
  const entryMoveId = await id(
    `INSERT INTO "AccountMove"
       (auto_post, currency_id, date, journal_id, move_type, review_state, state, name)
     VALUES ('no', $1, current_date, $2, 'entry', 'todo', 'posted', 'MISC/2026/0001')
     RETURNING id`,
    [currencyId, journalId],
  );
  const moveLine = async (
    moveId: bigint,
    accountId: bigint,
    displayType: string,
    balance: number,
    amountCurrency: number,
    debit: number,
    credit: number,
  ): Promise<bigint> =>
    id(
      `INSERT INTO "AccountMoveLine"
         (currency_id, display_type, move_id, account_id, balance, amount_currency, debit,
          credit, product_id, quantity, price_unit, name)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 1, 100, 'Flow line') RETURNING id`,
      [
        currencyId,
        displayType,
        moveId,
        accountId,
        balance,
        amountCurrency,
        debit,
        credit,
        productId,
      ],
    );
  // Customer invoice lines are credits: -100 - 10 on the receivable side of the sign.
  const invoiceProductLineId = await moveLine(
    invoiceId,
    incomeAccountId,
    'product',
    -100,
    -100,
    0,
    100,
  );
  await moveLine(invoiceId, incomeAccountId, 'tax', -10, -10, 0, 10);
  await moveLine(invoiceId, receivableAccountId, 'payment_term', 110, 110, 110, 0);
  const entryLineId = await moveLine(entryMoveId, receivableAccountId, 'product', 50, 50, 50, 0);
  await db.query(
    `INSERT INTO "sale_order_line_invoice_rel" (invoice_line_id, order_line_id)
     VALUES ($1, $2), ($3, $2)`,
    [invoiceProductLineId, confirmedOrderLineId, entryLineId],
  );

  return {
    companyId,
    customerId,
    confirmedOrderId,
    confirmedOrderLineId,
    confirmedOrderLineToInvoiceId,
    noDeliveryOrderId,
    cancelledOrderId,
    deliveryPickingId: delivery.pickingId,
    deliveryMoveId: delivery.moveId,
    cancelledPickingId: cancelled.pickingId,
    invoiceId,
    entryMoveId,
  };
}

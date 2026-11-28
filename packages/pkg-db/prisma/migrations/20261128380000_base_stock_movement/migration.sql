-- Source: odoo-old/addons/stock/models/{stock_picking_type,stock_picking,
-- stock_move,stock_move_line}.py and one fresh isolated Odoo 20 `stock`
-- profile on Docker PostgreSQL 17.12 (43 installed addons, not stock-only).
-- Evidence: /tmp/opencode/odoo-community-inventory.7J7Y1m/move-ref-pg17.txt.
-- Additive only; no prior row changes. One canonical move and move.line
-- identity each. No invented uniqueness, nonnegative CHECK or SQL default.

BEGIN;
-- CreateTable
CREATE TABLE "StockPickingType" (
    "id" BIGSERIAL NOT NULL,
    "name" JSONB NOT NULL,
    "code" TEXT NOT NULL,
    "move_type" TEXT NOT NULL,
    "sequence" INTEGER,
    "color" INTEGER,
    "barcode" TEXT,
    "active" BOOLEAN,
    "company_id" BIGINT NOT NULL,
    "default_location_src_id" BIGINT NOT NULL,
    "default_location_dest_id" BIGINT NOT NULL,
    "allocated_location_id" BIGINT,
    "warehouse_id" BIGINT,
    "return_picking_type_id" BIGINT,
    "sequence_id" BIGINT,
    "create_backorder" TEXT NOT NULL,
    "reservation_method" TEXT NOT NULL,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "StockPickingType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockPicking" (
    "id" BIGSERIAL NOT NULL,
    "name" TEXT,
    "origin" TEXT,
    "note" TEXT,
    "move_type" TEXT NOT NULL,
    "state" TEXT,
    "priority" TEXT,
    "backorder_id" BIGINT,
    "return_id" BIGINT,
    "location_id" BIGINT NOT NULL,
    "location_dest_id" BIGINT NOT NULL,
    "picking_type_id" BIGINT NOT NULL,
    "partner_id" BIGINT,
    "company_id" BIGINT,
    "user_id" BIGINT,
    "owner_id" BIGINT,
    "scheduled_date" TIMESTAMP(6),
    "date_deadline" TIMESTAMP(6),
    "date_done" TIMESTAMP(6),
    "shipping_weight" DECIMAL,
    "printed" BOOLEAN,
    "is_locked" BOOLEAN,
    "show_return" BOOLEAN,
    "batch_sequence" INTEGER,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "StockPicking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockMove" (
    "id" BIGSERIAL NOT NULL,
    "sequence" INTEGER,
    "priority" TEXT,
    "state" TEXT,
    "date" TIMESTAMP(6) NOT NULL,
    "date_deadline" TIMESTAMP(6),
    "company_id" BIGINT NOT NULL,
    "product_id" BIGINT NOT NULL,
    "uom_id" BIGINT NOT NULL,
    "location_id" BIGINT NOT NULL,
    "location_dest_id" BIGINT NOT NULL,
    "partner_id" BIGINT,
    "picking_id" BIGINT,
    "picking_type_id" BIGINT,
    "origin_returned_move_id" BIGINT,
    "warehouse_id" BIGINT,
    "product_qty" DECIMAL,
    "product_uom_qty" DECIMAL NOT NULL,
    "quantity" DECIMAL,
    "quantity_product_uom" DECIMAL,
    "procure_method" TEXT NOT NULL,
    "origin" TEXT,
    "reference" TEXT,
    "is_scrap" BOOLEAN,
    "is_inventory" BOOLEAN,
    "picked" BOOLEAN,
    "additional" BOOLEAN,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "StockMove_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockMoveLine" (
    "id" BIGSERIAL NOT NULL,
    "picking_id" BIGINT,
    "move_id" BIGINT,
    "company_id" BIGINT NOT NULL,
    "product_id" BIGINT,
    "uom_id" BIGINT NOT NULL,
    "package_id" BIGINT,
    "result_package_id" BIGINT,
    "lot_id" BIGINT,
    "owner_id" BIGINT,
    "location_id" BIGINT NOT NULL,
    "location_dest_id" BIGINT NOT NULL,
    "quantity" DECIMAL,
    "quantity_product_uom" DECIMAL,
    "state" TEXT,
    "lot_name" TEXT,
    "picked" BOOLEAN,
    "is_entire_pack" BOOLEAN,
    "date" TIMESTAMP(6),
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "StockMoveLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockMoveMoveRel" (
    "move_orig_id" BIGINT NOT NULL,
    "move_dest_id" BIGINT NOT NULL,

    CONSTRAINT "StockMoveMoveRel_pkey" PRIMARY KEY ("move_orig_id","move_dest_id")
);

-- CreateTable
CREATE TABLE "StockMoveLineConsumeRel" (
    "consume_line_id" BIGINT NOT NULL,
    "produce_line_id" BIGINT NOT NULL,

    CONSTRAINT "StockMoveLineConsumeRel_pkey" PRIMARY KEY ("consume_line_id","produce_line_id")
);

-- CreateIndex
CREATE INDEX "stock_picking_type__company_id_index" ON "StockPickingType"("company_id");

-- CreateIndex
CREATE INDEX "stock_picking_type__return_picking_type_id_index" ON "StockPickingType"("return_picking_type_id") WHERE (return_picking_type_id IS NOT NULL);

-- CreateIndex
CREATE INDEX "stock_picking__backorder_id_index" ON "StockPicking"("backorder_id") WHERE (backorder_id IS NOT NULL);

-- CreateIndex
CREATE INDEX "stock_picking__company_id_index" ON "StockPicking"("company_id");

-- CreateIndex
CREATE INDEX "stock_picking__owner_id_index" ON "StockPicking"("owner_id") WHERE (owner_id IS NOT NULL);

-- CreateIndex
CREATE INDEX "stock_picking__partner_id_index" ON "StockPicking"("partner_id") WHERE (partner_id IS NOT NULL);

-- CreateIndex
CREATE INDEX "stock_picking__picking_type_id_index" ON "StockPicking"("picking_type_id");

-- CreateIndex
CREATE INDEX "stock_picking__return_id_index" ON "StockPicking"("return_id") WHERE (return_id IS NOT NULL);

-- CreateIndex
CREATE INDEX "stock_picking__scheduled_date_index" ON "StockPicking"("scheduled_date");

-- CreateIndex
CREATE INDEX "stock_picking__state_index" ON "StockPicking"("state");

-- CreateIndex
CREATE UNIQUE INDEX "stock_picking_name_uniq" ON "StockPicking"("name", "company_id");

-- CreateIndex
CREATE INDEX "stock_move__company_id_index" ON "StockMove"("company_id");

-- CreateIndex
CREATE INDEX "stock_move__date_index" ON "StockMove"("date");

-- CreateIndex
CREATE INDEX "stock_move__location_id_index" ON "StockMove"("location_id");

-- CreateIndex
CREATE INDEX "stock_move__location_dest_id_index" ON "StockMove"("location_dest_id");

-- CreateIndex
CREATE INDEX "stock_move__origin_returned_move_id_index" ON "StockMove"("origin_returned_move_id");

-- CreateIndex
CREATE INDEX "stock_move__partner_id_index" ON "StockMove"("partner_id") WHERE (partner_id IS NOT NULL);

-- CreateIndex
CREATE INDEX "stock_move__picking_id_index" ON "StockMove"("picking_id");

-- CreateIndex
CREATE INDEX "stock_move__picking_type_id_index" ON "StockMove"("picking_type_id") WHERE (picking_type_id IS NOT NULL);

-- CreateIndex
CREATE INDEX "stock_move__product_id_index" ON "StockMove"("product_id");

-- CreateIndex
CREATE INDEX "stock_move__state_index" ON "StockMove"("state");

-- CreateIndex
CREATE INDEX "stock_move_product_location_index" ON "StockMove"("product_id", "location_id", "location_dest_id", "company_id", "state");

-- CreateIndex
CREATE INDEX "stock_move_line__company_id_index" ON "StockMoveLine"("company_id");

-- CreateIndex
CREATE INDEX "stock_move_line__location_id_index" ON "StockMoveLine"("location_id");

-- CreateIndex
CREATE INDEX "stock_move_line__location_dest_id_index" ON "StockMoveLine"("location_dest_id");

-- CreateIndex
CREATE INDEX "stock_move_line__lot_id_index" ON "StockMoveLine"("lot_id");

-- CreateIndex
CREATE INDEX "stock_move_line__move_id_index" ON "StockMoveLine"("move_id");

-- CreateIndex
CREATE INDEX "stock_move_line__owner_id_index" ON "StockMoveLine"("owner_id") WHERE (owner_id IS NOT NULL);

-- CreateIndex
CREATE INDEX "stock_move_line__picking_id_index" ON "StockMoveLine"("picking_id");

-- CreateIndex
CREATE INDEX "stock_move_line__product_id_index" ON "StockMoveLine"("product_id");

-- CreateIndex
CREATE INDEX "stock_move_line__result_package_id_index" ON "StockMoveLine"("result_package_id") WHERE (result_package_id IS NOT NULL);

-- CreateIndex
CREATE INDEX "stock_move_move_rel_move_dest_id_move_orig_id_idx" ON "StockMoveMoveRel"("move_dest_id", "move_orig_id");

-- CreateIndex
CREATE INDEX "stock_move_line_consume_rel_produce_line_id_consume_line_id_idx" ON "StockMoveLineConsumeRel"("produce_line_id", "consume_line_id");

-- AddForeignKey
ALTER TABLE "StockPickingType" ADD CONSTRAINT "StockPickingType_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockPickingType" ADD CONSTRAINT "StockPickingType_default_location_src_id_fkey" FOREIGN KEY ("default_location_src_id") REFERENCES "StockLocation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockPickingType" ADD CONSTRAINT "StockPickingType_default_location_dest_id_fkey" FOREIGN KEY ("default_location_dest_id") REFERENCES "StockLocation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockPickingType" ADD CONSTRAINT "StockPickingType_allocated_location_id_fkey" FOREIGN KEY ("allocated_location_id") REFERENCES "StockLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockPickingType" ADD CONSTRAINT "StockPickingType_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "StockWarehouse"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockPickingType" ADD CONSTRAINT "StockPickingType_return_picking_type_id_fkey" FOREIGN KEY ("return_picking_type_id") REFERENCES "StockPickingType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockPickingType" ADD CONSTRAINT "StockPickingType_sequence_id_fkey" FOREIGN KEY ("sequence_id") REFERENCES "RecordSequence"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockPicking" ADD CONSTRAINT "StockPicking_backorder_id_fkey" FOREIGN KEY ("backorder_id") REFERENCES "StockPicking"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockPicking" ADD CONSTRAINT "StockPicking_return_id_fkey" FOREIGN KEY ("return_id") REFERENCES "StockPicking"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockPicking" ADD CONSTRAINT "StockPicking_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "StockLocation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockPicking" ADD CONSTRAINT "StockPicking_location_dest_id_fkey" FOREIGN KEY ("location_dest_id") REFERENCES "StockLocation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockPicking" ADD CONSTRAINT "StockPicking_picking_type_id_fkey" FOREIGN KEY ("picking_type_id") REFERENCES "StockPickingType"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockPicking" ADD CONSTRAINT "StockPicking_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockPicking" ADD CONSTRAINT "StockPicking_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockPicking" ADD CONSTRAINT "StockPicking_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockPicking" ADD CONSTRAINT "StockPicking_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockMove" ADD CONSTRAINT "StockMove_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockMove" ADD CONSTRAINT "StockMove_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockMove" ADD CONSTRAINT "StockMove_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockMove" ADD CONSTRAINT "StockMove_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "StockLocation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockMove" ADD CONSTRAINT "StockMove_location_dest_id_fkey" FOREIGN KEY ("location_dest_id") REFERENCES "StockLocation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockMove" ADD CONSTRAINT "StockMove_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockMove" ADD CONSTRAINT "StockMove_picking_id_fkey" FOREIGN KEY ("picking_id") REFERENCES "StockPicking"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockMove" ADD CONSTRAINT "StockMove_picking_type_id_fkey" FOREIGN KEY ("picking_type_id") REFERENCES "StockPickingType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockMove" ADD CONSTRAINT "StockMove_origin_returned_move_id_fkey" FOREIGN KEY ("origin_returned_move_id") REFERENCES "StockMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockMove" ADD CONSTRAINT "StockMove_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "StockWarehouse"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockMoveLine" ADD CONSTRAINT "StockMoveLine_picking_id_fkey" FOREIGN KEY ("picking_id") REFERENCES "StockPicking"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockMoveLine" ADD CONSTRAINT "StockMoveLine_move_id_fkey" FOREIGN KEY ("move_id") REFERENCES "StockMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockMoveLine" ADD CONSTRAINT "StockMoveLine_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockMoveLine" ADD CONSTRAINT "StockMoveLine_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockMoveLine" ADD CONSTRAINT "StockMoveLine_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockMoveLine" ADD CONSTRAINT "StockMoveLine_package_id_fkey" FOREIGN KEY ("package_id") REFERENCES "StockPackage"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockMoveLine" ADD CONSTRAINT "StockMoveLine_result_package_id_fkey" FOREIGN KEY ("result_package_id") REFERENCES "StockPackage"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockMoveLine" ADD CONSTRAINT "StockMoveLine_lot_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "StockLot"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockMoveLine" ADD CONSTRAINT "StockMoveLine_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockMoveLine" ADD CONSTRAINT "StockMoveLine_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "StockLocation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockMoveLine" ADD CONSTRAINT "StockMoveLine_location_dest_id_fkey" FOREIGN KEY ("location_dest_id") REFERENCES "StockLocation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockMoveMoveRel" ADD CONSTRAINT "StockMoveMoveRel_move_orig_id_fkey" FOREIGN KEY ("move_orig_id") REFERENCES "StockMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockMoveMoveRel" ADD CONSTRAINT "StockMoveMoveRel_move_dest_id_fkey" FOREIGN KEY ("move_dest_id") REFERENCES "StockMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockMoveLineConsumeRel" ADD CONSTRAINT "StockMoveLineConsumeRel_consume_line_id_fkey" FOREIGN KEY ("consume_line_id") REFERENCES "StockMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockMoveLineConsumeRel" ADD CONSTRAINT "StockMoveLineConsumeRel_produce_line_id_fkey" FOREIGN KEY ("produce_line_id") REFERENCES "StockMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- Source named UNIQUE constraint, reusing the compatible generated index.
ALTER TABLE "StockPicking" ADD CONSTRAINT "stock_picking_name_uniq"
  UNIQUE USING INDEX "stock_picking_name_uniq";

COMMIT;

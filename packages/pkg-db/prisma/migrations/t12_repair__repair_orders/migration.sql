-- Slice S16, addon `repair`: repair orders.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S16".

-- CreateTable
CREATE TABLE "repair_order" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "company_id" BIGINT NOT NULL,
    "internal_notes" TEXT,
    "is_parts_available" BOOLEAN,
    "is_parts_late" BOOLEAN,
    "location_dest_id" BIGINT NOT NULL,
    "location_id" BIGINT NOT NULL,
    "lot_id" BIGINT,
    "move_id" BIGINT,
    "name" TEXT NOT NULL,
    "partner_id" BIGINT,
    "parts_location_id" BIGINT NOT NULL,
    "picking_id" BIGINT,
    "picking_type_id" BIGINT NOT NULL,
    "priority" TEXT,
    "product_id" BIGINT,
    "product_location_dest_id" BIGINT NOT NULL,
    "product_location_src_id" BIGINT NOT NULL,
    "product_qty" DECIMAL,
    "recycle_location_id" BIGINT NOT NULL,
    "repair_properties" JSONB,
    "sale_order_id" BIGINT,
    "sale_order_line_id" BIGINT,
    "schedule_date" TIMESTAMPTZ(6) NOT NULL,
    "state" TEXT,
    "under_warranty" BOOLEAN,
    "uom_id" BIGINT,
    "user_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "repair_order_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "repair_service_line" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "description" JSONB,
    "product_id" BIGINT,
    "quantity" DECIMAL NOT NULL,
    "repair_id" BIGINT,
    "sequence" INTEGER,
    "uom_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "repair_service_line_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "repair_tags" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "color" INTEGER,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "repair_tags_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "repair_order_repair_tags_rel" (
    "repair_order_id" BIGINT NOT NULL,
    "repair_tags_id" BIGINT NOT NULL,

    CONSTRAINT "repair_order_repair_tags_rel_pkey" PRIMARY KEY ("repair_order_id","repair_tags_id")
);


-- CreateTable
CREATE TABLE "stock_reference_repair_rel" (
    "repair_id" BIGINT NOT NULL,
    "reference_id" BIGINT NOT NULL,

    CONSTRAINT "stock_reference_repair_rel_pkey" PRIMARY KEY ("repair_id","reference_id")
);


-- CreateTable
CREATE TABLE "SaleOrderLineRepair" (
    "sale_order_line_id" BIGINT NOT NULL,
    "repair_service_line_id" BIGINT,

    CONSTRAINT "SaleOrderLineRepair_pkey" PRIMARY KEY ("sale_order_line_id")
);


-- CreateTable
CREATE TABLE "AccountMoveRepair" (
    "account_move_id" BIGINT NOT NULL,
    "repair_order_id" BIGINT,

    CONSTRAINT "AccountMoveRepair_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "AccountMoveLineRepair" (
    "account_move_line_id" BIGINT NOT NULL,
    "repair_service_line_id" BIGINT,

    CONSTRAINT "AccountMoveLineRepair_pkey" PRIMARY KEY ("account_move_line_id")
);


-- CreateTable
CREATE TABLE "StockMoveRepair" (
    "stock_move_id" BIGINT NOT NULL,
    "repair_id" BIGINT,
    "repair_line_type" TEXT,

    CONSTRAINT "StockMoveRepair_pkey" PRIMARY KEY ("stock_move_id")
);


-- CreateTable
CREATE TABLE "StockPickingTypeRepair" (
    "stock_picking_type_id" BIGINT NOT NULL,
    "default_product_location_dest_id" BIGINT,
    "default_product_location_src_id" BIGINT,
    "default_recycle_location_dest_id" BIGINT,
    "default_remove_location_dest_id" BIGINT,
    "repair_properties_definition" JSONB,

    CONSTRAINT "StockPickingTypeRepair_pkey" PRIMARY KEY ("stock_picking_type_id")
);


-- CreateTable
CREATE TABLE "StockWarehouseRepair" (
    "stock_warehouse_id" BIGINT NOT NULL,
    "repair_mto_pull_id" BIGINT,
    "repair_type_id" BIGINT,

    CONSTRAINT "StockWarehouseRepair_pkey" PRIMARY KEY ("stock_warehouse_id")
);


-- CreateIndex
CREATE INDEX "repair_order_company_id_idx" ON "repair_order"("company_id");


-- CreateIndex
CREATE INDEX "repair_order_location_dest_id_idx" ON "repair_order"("location_dest_id");


-- CreateIndex
CREATE INDEX "repair_order_location_id_idx" ON "repair_order"("location_id");


-- CreateIndex
CREATE INDEX "repair_order_lot_id_idx" ON "repair_order"("lot_id");


-- CreateIndex
CREATE INDEX "repair_order_move_id_idx" ON "repair_order"("move_id");


-- CreateIndex
CREATE INDEX "repair_order_partner_id_idx" ON "repair_order"("partner_id");


-- CreateIndex
CREATE INDEX "repair_order_parts_location_id_idx" ON "repair_order"("parts_location_id");


-- CreateIndex
CREATE INDEX "repair_order_picking_id_idx" ON "repair_order"("picking_id");


-- CreateIndex
CREATE INDEX "repair_order_picking_type_id_idx" ON "repair_order"("picking_type_id");


-- CreateIndex
CREATE INDEX "repair_order_product_id_idx" ON "repair_order"("product_id");


-- CreateIndex
CREATE INDEX "repair_order_product_location_dest_id_idx" ON "repair_order"("product_location_dest_id");


-- CreateIndex
CREATE INDEX "repair_order_product_location_src_id_idx" ON "repair_order"("product_location_src_id");


-- CreateIndex
CREATE INDEX "repair_order_recycle_location_id_idx" ON "repair_order"("recycle_location_id");


-- CreateIndex
CREATE INDEX "repair_order_sale_order_id_idx" ON "repair_order"("sale_order_id");


-- CreateIndex
CREATE INDEX "repair_order_sale_order_line_id_idx" ON "repair_order"("sale_order_line_id");


-- CreateIndex
CREATE INDEX "repair_order_schedule_date_idx" ON "repair_order"("schedule_date");


-- CreateIndex
CREATE INDEX "repair_order_state_idx" ON "repair_order"("state");


-- CreateIndex
CREATE INDEX "repair_order_uom_id_idx" ON "repair_order"("uom_id");


-- CreateIndex
CREATE INDEX "repair_order_user_id_idx" ON "repair_order"("user_id");



-- CreateIndex
CREATE INDEX "repair_service_line_product_id_idx" ON "repair_service_line"("product_id");


-- CreateIndex
CREATE INDEX "repair_service_line_repair_id_idx" ON "repair_service_line"("repair_id");


-- CreateIndex
CREATE INDEX "repair_service_line_uom_id_idx" ON "repair_service_line"("uom_id");


-- CreateIndex
CREATE UNIQUE INDEX "repair_tags__name_uniq" ON "repair_tags"("name");


-- CreateIndex
CREATE INDEX "repair_order_repair_tags_rel_repair_tags_id_repair_order_id_idx" ON "repair_order_repair_tags_rel"("repair_tags_id", "repair_order_id");


-- CreateIndex
CREATE INDEX "stock_reference_repair_rel_reference_id_repair_id_idx" ON "stock_reference_repair_rel"("reference_id", "repair_id");


-- CreateIndex
CREATE INDEX "SaleOrderLineRepair_repair_service_line_id_idx" ON "SaleOrderLineRepair"("repair_service_line_id");


-- CreateIndex
CREATE INDEX "AccountMoveRepair_repair_order_id_idx" ON "AccountMoveRepair"("repair_order_id");


-- CreateIndex
CREATE INDEX "AccountMoveLineRepair_repair_service_line_id_idx" ON "AccountMoveLineRepair"("repair_service_line_id");


-- CreateIndex
CREATE INDEX "StockMoveRepair_repair_id_idx" ON "StockMoveRepair"("repair_id");


-- CreateIndex
CREATE INDEX "StockMoveRepair_repair_line_type_idx" ON "StockMoveRepair"("repair_line_type");


-- CreateIndex
CREATE INDEX "StockPickingTypeRepair_default_product_location_dest_id_idx" ON "StockPickingTypeRepair"("default_product_location_dest_id");


-- CreateIndex
CREATE INDEX "StockPickingTypeRepair_default_product_location_src_id_idx" ON "StockPickingTypeRepair"("default_product_location_src_id");


-- CreateIndex
CREATE INDEX "StockPickingTypeRepair_default_recycle_location_dest_id_idx" ON "StockPickingTypeRepair"("default_recycle_location_dest_id");


-- CreateIndex
CREATE INDEX "StockPickingTypeRepair_default_remove_location_dest_id_idx" ON "StockPickingTypeRepair"("default_remove_location_dest_id");


-- CreateIndex
CREATE INDEX "StockWarehouseRepair_repair_mto_pull_id_idx" ON "StockWarehouseRepair"("repair_mto_pull_id");


-- CreateIndex
CREATE INDEX "StockWarehouseRepair_repair_type_id_idx" ON "StockWarehouseRepair"("repair_type_id");


-- AddForeignKey
ALTER TABLE "repair_order" ADD CONSTRAINT "repair_order_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "repair_order" ADD CONSTRAINT "repair_order_location_dest_id_fkey" FOREIGN KEY ("location_dest_id") REFERENCES "StockLocation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "repair_order" ADD CONSTRAINT "repair_order_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "StockLocation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "repair_order" ADD CONSTRAINT "repair_order_lot_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "StockLot"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "repair_order" ADD CONSTRAINT "repair_order_move_id_fkey" FOREIGN KEY ("move_id") REFERENCES "StockMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "repair_order" ADD CONSTRAINT "repair_order_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "repair_order" ADD CONSTRAINT "repair_order_parts_location_id_fkey" FOREIGN KEY ("parts_location_id") REFERENCES "StockLocation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "repair_order" ADD CONSTRAINT "repair_order_picking_id_fkey" FOREIGN KEY ("picking_id") REFERENCES "StockPicking"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "repair_order" ADD CONSTRAINT "repair_order_picking_type_id_fkey" FOREIGN KEY ("picking_type_id") REFERENCES "StockPickingType"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "repair_order" ADD CONSTRAINT "repair_order_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "repair_order" ADD CONSTRAINT "repair_order_product_location_dest_id_fkey" FOREIGN KEY ("product_location_dest_id") REFERENCES "StockLocation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "repair_order" ADD CONSTRAINT "repair_order_product_location_src_id_fkey" FOREIGN KEY ("product_location_src_id") REFERENCES "StockLocation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "repair_order" ADD CONSTRAINT "repair_order_recycle_location_id_fkey" FOREIGN KEY ("recycle_location_id") REFERENCES "StockLocation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "repair_order" ADD CONSTRAINT "repair_order_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "repair_order" ADD CONSTRAINT "repair_order_sale_order_line_id_fkey" FOREIGN KEY ("sale_order_line_id") REFERENCES "sale_order_line"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "repair_order" ADD CONSTRAINT "repair_order_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "repair_order" ADD CONSTRAINT "repair_order_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "repair_service_line" ADD CONSTRAINT "repair_service_line_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "repair_service_line" ADD CONSTRAINT "repair_service_line_repair_id_fkey" FOREIGN KEY ("repair_id") REFERENCES "repair_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "repair_service_line" ADD CONSTRAINT "repair_service_line_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "repair_order_repair_tags_rel" ADD CONSTRAINT "repair_order_repair_tags_rel_repair_order_id_fkey" FOREIGN KEY ("repair_order_id") REFERENCES "repair_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "repair_order_repair_tags_rel" ADD CONSTRAINT "repair_order_repair_tags_rel_repair_tags_id_fkey" FOREIGN KEY ("repair_tags_id") REFERENCES "repair_tags"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "stock_reference_repair_rel" ADD CONSTRAINT "stock_reference_repair_rel_repair_id_fkey" FOREIGN KEY ("repair_id") REFERENCES "repair_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "stock_reference_repair_rel" ADD CONSTRAINT "stock_reference_repair_rel_reference_id_fkey" FOREIGN KEY ("reference_id") REFERENCES "StockReference"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderLineRepair" ADD CONSTRAINT "SaleOrderLineRepair_sale_order_line_id_fkey" FOREIGN KEY ("sale_order_line_id") REFERENCES "sale_order_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderLineRepair" ADD CONSTRAINT "SaleOrderLineRepair_repair_service_line_id_fkey" FOREIGN KEY ("repair_service_line_id") REFERENCES "repair_service_line"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveRepair" ADD CONSTRAINT "AccountMoveRepair_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveRepair" ADD CONSTRAINT "AccountMoveRepair_repair_order_id_fkey" FOREIGN KEY ("repair_order_id") REFERENCES "repair_order"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineRepair" ADD CONSTRAINT "AccountMoveLineRepair_account_move_line_id_fkey" FOREIGN KEY ("account_move_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineRepair" ADD CONSTRAINT "AccountMoveLineRepair_repair_service_line_id_fkey" FOREIGN KEY ("repair_service_line_id") REFERENCES "repair_service_line"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveRepair" ADD CONSTRAINT "StockMoveRepair_stock_move_id_fkey" FOREIGN KEY ("stock_move_id") REFERENCES "StockMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveRepair" ADD CONSTRAINT "StockMoveRepair_repair_id_fkey" FOREIGN KEY ("repair_id") REFERENCES "repair_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingTypeRepair" ADD CONSTRAINT "StockPickingTypeRepair_stock_picking_type_id_fkey" FOREIGN KEY ("stock_picking_type_id") REFERENCES "StockPickingType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingTypeRepair" ADD CONSTRAINT "StockPickingTypeRepair_default_product_location_dest_id_fkey" FOREIGN KEY ("default_product_location_dest_id") REFERENCES "StockLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingTypeRepair" ADD CONSTRAINT "StockPickingTypeRepair_default_product_location_src_id_fkey" FOREIGN KEY ("default_product_location_src_id") REFERENCES "StockLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingTypeRepair" ADD CONSTRAINT "StockPickingTypeRepair_default_recycle_location_dest_id_fkey" FOREIGN KEY ("default_recycle_location_dest_id") REFERENCES "StockLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingTypeRepair" ADD CONSTRAINT "StockPickingTypeRepair_default_remove_location_dest_id_fkey" FOREIGN KEY ("default_remove_location_dest_id") REFERENCES "StockLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseRepair" ADD CONSTRAINT "StockWarehouseRepair_stock_warehouse_id_fkey" FOREIGN KEY ("stock_warehouse_id") REFERENCES "StockWarehouse"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseRepair" ADD CONSTRAINT "StockWarehouseRepair_repair_mto_pull_id_fkey" FOREIGN KEY ("repair_mto_pull_id") REFERENCES "StockRule"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseRepair" ADD CONSTRAINT "StockWarehouseRepair_repair_type_id_fkey" FOREIGN KEY ("repair_type_id") REFERENCES "StockPickingType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "repair_order" ADD CONSTRAINT "repair_order_priority_check" CHECK ("priority" IS NULL OR "priority" IN ('0', '1'));
ALTER TABLE "repair_order" ADD CONSTRAINT "repair_order_state_check" CHECK ("state" IS NULL OR "state" IN ('draft', 'confirmed', 'done', 'cancel'));
ALTER TABLE "repair_service_line" ADD CONSTRAINT "repair_service_line_description_object_check" CHECK ("description" IS NULL OR jsonb_typeof("description") = 'object');
ALTER TABLE "StockMoveRepair" ADD CONSTRAINT "StockMoveRepair_repair_line_type_check" CHECK ("repair_line_type" IS NULL OR "repair_line_type" IN ('add', 'remove', 'recycle'));
